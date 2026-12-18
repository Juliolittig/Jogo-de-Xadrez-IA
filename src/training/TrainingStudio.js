import { createScene } from '../core/Scene.js';
import { createMoveHandler } from '../chess/MoveHandler.js';
import { StockfishEngine } from '../chess/StockfishEngine.js';
import { exercises } from './Exercises.js';
import { TrainingSession } from './TrainingSession.js';
import { TrainingProgress } from './TrainingProgress.js';
import { PositionCoach } from './PositionCoach.js';

const $ = (selector) => document.querySelector(selector);
const categoryNames = {
  fundamentos: 'Fundamentos', tatica: 'Tática', calculo: 'Cálculo',
  finais: 'Finais', estrategia: 'Estratégia'
};
const objectives = {
  mate: 'Encontre o xeque-mate em um lance.',
  mate2: 'Force o mate em até dois lances. O adversário responderá à sua primeira jogada.',
  capture: 'Capture a peça indicada.',
  fork: 'Crie uma ameaça dupla contra as duas casas indicadas.',
  escort: 'Garanta uma promoção segura em até dois lances. O adversário tentará impedir.',
  promote: 'Promova o peão sem deixá-lo ser capturado imediatamente.',
  position: 'Escolha uma continuação forte. O Stockfish avaliará sua decisão.'
};

export class TrainingStudio {
  constructor(audio) {
    this.audio = audio;
    this.dialog = $('#training-dialog');
    this.progress = new TrainingProgress();
    this.index = 0;
    this.category = 'all';
    this.scene = null;
    this.engine = null;
    this.coach = null;
    this.timer = null;
    this.busy = false;
    $('#open-training').addEventListener('click', () => this.open());
    $('#training-close').addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('close', () => this.close());
    $('#training-category').addEventListener('change', (event) => {
      this.category = event.target.value;
      this.changeCategory();
    });
    $('#training-picker').addEventListener('change', (event) => {
      this.index = Number(event.target.value);
      this.load();
    });
    $('#training-next').addEventListener('click', () => {
      const list = this.filtered();
      const next = list[(list.indexOf(this.index) + 1) % list.length];
      if (next !== undefined) { this.index = next; this.load(); }
    });
    $('#training-reset').addEventListener('click', () => this.load());
    $('#training-hint').addEventListener('click', () => this.hint());
    $('#training-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const match = $('#training-input').value.trim().toLowerCase().match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/);
      if (match) this.attempt(match[1], match[2], match[3]);
      else this.message('Use origem e destino, por exemplo e2e4.');
      $('#training-input').value = '';
    });
  }

  filtered() {
    return exercises.map((exercise, index) => ({ exercise, index })).filter(({ exercise }) =>
      this.category === 'all' || (this.category === 'review'
        ? this.progress.needsReview(exercise.id) : exercise.category === this.category)).map(({ index }) => index);
  }

  changeCategory() {
    const list = this.filtered();
    if (!list.length) {
      this.category = 'all';
      $('#training-category').value = 'all';
      this.load();
      this.message('Nenhuma revisão pendente agora. Continue com um novo exercício.');
      return;
    }
    this.index = list.find((i) => !this.progress.solved(exercises[i].id)) ?? list[0];
    this.load();
  }

  open() {
    this.dialog.showModal();
    $('#training-canvas').hidden = false;
    try {
      this.scene = createScene($('#training-canvas'));
      this.scene.setEffectsEnabled(this.audio.settings.effects);
      this.removeHandler = createMoveHandler($('#training-canvas'), this.scene, {
        canDrag: (square) => !this.busy && !this.session.done && this.session.chess.get(square)?.color === this.session.chess.turn(),
        onSquare: (square) => this.select(square),
        onDragStart: (square) => this.select(square),
        onDrop: (from, to) => { if (to && from !== to) this.attempt(from, to); else this.select(from); },
        onFocusSquare: (focus) => { this.focus = focus; this.mark(); }
      });
    } catch {
      $('#training-canvas').hidden = true;
      $('#training-fallback').hidden = false;
    }
    this.changeCategory();
  }

  close() {
    this.stopWork();
    this.removeHandler?.();
    this.removeHandler = null;
    this.scene?.dispose();
    this.scene = null;
    this.engine?.dispose();
    this.engine = null;
    $('#training-fallback').hidden = true;
  }

  stopWork() {
    this.coach?.cancel();
    this.coach = null;
    clearTimeout(this.timer);
    this.timer = null;
    this.busy = false;
  }

  load() {
    this.stopWork();
    const exercise = exercises[this.index];
    this.session = new TrainingSession(exercise);
    this.selected = null;
    this.focus = null;
    this.tip = null;
    this.scene?.setPosition(this.session.chess.board());
    this.scene?.reset();
    if (this.session.chess.turn() === 'b') this.scene?.flip();
    if (exercise.goal === 'position') {
      if (!this.engine) {
        const base = new URL(import.meta.env.BASE_URL, document.baseURI);
        this.engine = new StockfishEngine(new URL('engine/stockfish-19-lite-single.js', base).href);
      }
      this.coach = new PositionCoach(this.engine, exercise.fen);
    }
    $('#training-title').textContent = exercise.title;
    const target = exercise.target ? ' Casa-alvo: ' + exercise.target + '.' :
      exercise.targets ? ' Casas-alvo: ' + exercise.targets.join(' e ') + '.' : '';
    $('#training-objective').textContent = (this.session.chess.turn() === 'w' ? 'Brancas' : 'Negras') +
      ' jogam · ' + objectives[exercise.goal] + target;
    $('#training-lesson').textContent = '';
    this.refreshPicker();
    this.message('Selecione uma peça e escolha o destino.');
    this.mark();
  }

  refreshPicker() {
    const list = this.filtered();
    if (this.category === 'review' && !list.includes(this.index)) list.push(this.index);
    const picker = $('#training-picker');
    picker.replaceChildren();
    for (const i of list) {
      const exercise = exercises[i];
      const option = document.createElement('option');
      option.value = String(i);
      option.textContent = (this.progress.solved(exercise.id) ? '✓ ' : '') + exercise.title;
      picker.append(option);
    }
    picker.value = String(this.index);
    const solved = exercises.filter((exercise) => this.progress.solved(exercise.id)).length;
    $('#training-count').textContent = categoryNames[exercises[this.index].category] + ' · ' +
      exercises[this.index].level + ' · ' + solved + ' de ' + exercises.length + ' concluídos';
    const progress = $('#training-progress');
    progress.max = exercises.length;
    progress.value = solved;
  }

  message(text) { $('#training-status').textContent = text; }

  mark() {
    if (!this.session) return;
    this.scene?.setIndicators({
      selected: this.selected, focus: this.focus, hint: this.tip,
      legal: this.selected && !this.session.done ? this.session.chess.moves({ square: this.selected, verbose: true }) : []
    });
  }

  select(square) {
    if (this.busy || this.session.done || !square) return;
    const chess = this.session.chess;
    if (chess.get(square)?.color === chess.turn()) {
      this.selected = this.selected === square ? null : square;
      this.tip = null;
      this.mark();
    } else if (this.selected) this.attempt(this.selected, square);
  }

  async attempt(from, to, promotion) {
    if (this.busy || this.session.done) return;
    const session = this.session;
    const move = session.legalMove(from, to, promotion);
    if (!move) { this.message('Esse lance é ilegal. Tente outra casa.'); this.audio.play('retry'); return; }
    let accepted = false;
    if (session.exercise.goal === 'position') {
      this.busy = true;
      this.message('O motor está avaliando sua decisão…');
      try {
        const result = await this.coach.assess(move);
        if (this.session !== session || !this.dialog.open) return;
        accepted = result.accepted;
      } catch {
        if (this.session === session && this.dialog.open) this.message('Não foi possível avaliar. Tente novamente.');
        return;
      } finally { if (this.session === session) this.busy = false; }
    }
    const result = session.play(move, accepted);
    if (result.status === 'incorrect') {
      this.progress.record(session.exercise.id, false);
      this.message('Lance legal, mas o objetivo ainda não foi atingido. Reavalie a posição.');
      this.audio.play('retry');
      return;
    }
    this.selected = null;
    this.tip = null;
    this.scene?.setPosition(result.boardAfterPlayer, result.move);
    this.mark();
    if (result.status === 'continue') {
      this.busy = true;
      this.message(session.exercise.goal === 'escort' ? 'Boa preparação. Observe a resposta e encontre a promoção.' : 'Boa chave. Observe a resposta adversária e encontre o mate.');
      this.timer = setTimeout(() => {
        this.scene?.setPosition(result.board, result.reply);
        this.busy = false;
      }, 360);
      return;
    }
    if (result.status === 'solved') {
      this.progress.record(session.exercise.id, true);
      this.audio.play('success');
      $('#training-lesson').textContent = session.exercise.lesson +
        (session.exercise.goal === 'position' && this.coach?.line() ? ' Linha do motor: ' + this.coach.line() + '.' : '');
      this.message('Objetivo concluído. Avance ou escolha outro exercício.');
      this.refreshPicker();
    }
  }

  async hint() {
    if (this.busy || this.session.done) return;
    const session = this.session;
    let tip = session.hints()[0];
    if (session.exercise.goal === 'position') {
      this.busy = true;
      this.message('Calculando uma dica…');
      try { tip = (await this.coach.start()).move; }
      catch { if (this.session === session) this.message('Não foi possível calcular a dica.'); return; }
      finally { if (this.session === session) this.busy = false; }
    }
    if (this.session !== session || !this.dialog.open || !tip) return;
    this.tip = tip;
    this.selected = null;
    this.mark();
    this.message('Dica: observe as casas destacadas.');
  }
}
