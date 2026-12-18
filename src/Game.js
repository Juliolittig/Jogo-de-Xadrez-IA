import { ChessController } from './chess/ChessController.js';
import { Chess } from 'chess.js';
import { createPlayers } from './chess/ComputerPlayer.js';
import { StockfishEngine } from './chess/StockfishEngine.js';
import { analyzeGame } from './chess/GameAnalysis.js';
import { StudyInterface } from './interface/StudyInterface.js';
import { createMoveHandler } from './chess/MoveHandler.js';
import { GAME_KEY, SETTINGS_KEY, readStorage, writeStorage } from './storage.js';
import { GameInterface, notation } from './interface/GameInterface.js';

const defaults = {
  coordinates: true, legalHints: true, mode: 'local', humanColor: 'w', level: 1
};
const $ = (selector) => document.querySelector(selector);

function parseMove(text) {
  const match = text.toLowerCase().replace(/\s/g, '').match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/);
  return match ? { from: match[1], to: match[2], promotion: match[3] } : null;
}

export function startGame(sharedScene, audio) {
  const controller = new ChessController();
  const ui = new GameInterface();
  const study = new StudyInterface();
  const base = new URL(import.meta.env.BASE_URL, document.baseURI);
  const engine = new StockfishEngine(new URL('engine/stockfish-19-lite-single.js', base).href);
  const savedSettings = readStorage(SETTINGS_KEY);
  let preferences = { ...defaults, ...savedSettings };
  let players = createPlayers(preferences, engine);
  let selected = null;
  let focus = null;
  let pending = null;
  const scene = sharedScene;
  let suspended = false;
  let lastSavedSecond = -1;
  let computerTask = null;
  let hintTask = null;
  let hint = null;
  let analysisTask = null;
  let review = null;

  const savedGame = readStorage(GAME_KEY);
  if (savedGame) {
    try { controller.restore(savedGame); } catch { controller.reset(); }
  }

  try {
    if (!scene) throw new Error('WebGL indisponível.');
    scene.setPosition(controller.board());
    scene.setCoordinates(preferences.coordinates);
    orientForPlayer();
  } catch (error) {
    console.error('Falha ao iniciar a cena 3D:', error);
    $('#scene-error').hidden = false;
    document.querySelectorAll('.stage-tools button').forEach((button) => { button.disabled = true; });
  }

  function cancelComputer() {
    computerTask?.abort();
    computerTask = null;
  }

  function cancelHint() {
    hintTask?.abort();
    hintTask = null;
    if (hint) {
      hint = null;
      indicators();
    }
  }

  function orientForPlayer() {
    scene?.reset();
    if (preferences.mode === 'computer' && preferences.humanColor === 'b') scene?.flip();
  }

  function scheduleComputer() {
    cancelComputer();
    $('#retry-ai').hidden = true;
    const color = controller.chess.turn();
    if (suspended || controller.outcome || controller.paused || players.isHuman(color)) return;
    const task = new AbortController();
    computerTask = task;
    ui.message('O adversário está escolhendo um lance.');
    players.chooseMove(color, {
      fen: controller.chess.fen(),
      history: controller.history().map(({ from, to, promotion }) => ({ from, to, promotion })),
      signal: task.signal
    }).then((move) => {
      if (task.signal.aborted || controller.paused || controller.outcome || controller.chess.turn() !== color) return;
      if (!move || !play(move.from, move.to, move.promotion)) {
        ui.message('O jogador automático não forneceu um lance legal.');
        $('#retry-ai').hidden = false;
      }
    }).catch((error) => {
      if (!task.signal.aborted) {
        console.error('Falha no jogador automático:', error);
        ui.message('Não foi possível obter o lance do adversário.');
        $('#retry-ai').hidden = false;
      }
    });
  }

  function save() {
    writeStorage(GAME_KEY, controller.snapshot());
  }

  function indicators() {
    const check = controller.chess.isCheck()
      ? controller.chess.findPiece({ type: 'k', color: controller.chess.turn() })[0] : null;
    const history = controller.history();
    scene?.setIndicators({
      selected, legal: selected ? controller.legalMoves(selected) : [],
      last: history.at(-1), check, focus, hint, showLegal: preferences.legalHints
    });
  }

  function refresh() {
    ui.update(controller, selected, focus);
    study.mode(preferences, players.isHuman(controller.chess.turn()), controller.outcome, controller.history().length > 0);
    if (preferences.mode === 'computer') {
      $('#undo').disabled = !controller.history().some((move) => move.color === preferences.humanColor);
    }
    indicators();
  }

  function clearSelection() {
    selected = null;
    pending = null;
  }

  function finishTimeout() {
    if (!controller.outcome) return false;
    clearSelection();
    cancelHint();
    cancelComputer();
    ui.closePromotion();
    refresh();
    save();
    return true;
  }

  function play(from, to, promotion) {
    cancelHint();
    const move = controller.move(from, to, promotion);
    if (!move) {
      if (controller.outcome) finishTimeout();
      else ui.message('Movimento ilegal. Escolha uma casa indicada.');
      return false;
    }
    clearSelection();
    focus = null;
    audio?.play(controller.outcome ? 'end' : controller.chess.isCheck() ? 'check' : move.captured ? 'capture' : 'move');
    scene?.setPosition(controller.board(), move);
    refresh();
    save();
    scheduleComputer();
    return true;
  }

  function attempt(from, to, promotion) {
    const candidates = controller.legalMoves(from).filter((move) => move.to === to);
    if (!candidates.length) {
      ui.message('Movimento ilegal. Escolha uma casa indicada.');
      return false;
    }
    if (candidates[0].promotion && !promotion) {
      pending = { from, to };
      ui.promotion();
      return true;
    }
    return play(from, to, promotion);
  }

  function select(square) {
    if (review) return;
    if (controller.tick()) { finishTimeout(); return; }
    selected = square;
    focus = null;
    refresh();
  }

  function onSquare(square) {
    if (review || !players.isHuman(controller.chess.turn())) return;
    if (controller.tick()) { finishTimeout(); return; }
    if (!square) { clearSelection(); refresh(); return; }
    const piece = controller.chess.get(square);
    if (piece?.color === controller.chess.turn()) {
      if (selected === square) clearSelection();
      else selected = square;
      focus = null;
      refresh();
    } else if (selected) {
      attempt(selected, square);
    }
  }

  function pause() {
    cancelComputer();
    cancelHint();
    controller.pause();
    if (controller.outcome) {
      finishTimeout();
      return false;
    }
    return true;
  }
  function resume() {
    if (suspended) return;
    controller.resume();
    refresh();
    scheduleComputer();
  }

  function newGame(options = controller.options) {
    cancelHint();
    cancelComputer();
    controller.reset(options);
    clearSelection();
    focus = null;
    scene?.setPosition(controller.board());
    orientForPlayer();
    refresh();
    save();
    scheduleComputer();
  }

  ui.bind({
    settings() {
      if (!controller.outcome && !pause()) return;
      ui.settings({ ...preferences, ...controller.options });
    },
    opponent() {
      if (!controller.outcome && !pause()) return;
      ui.settings({ ...preferences, ...controller.options, mode: 'computer' });
    },
    applySettings(options) {
      const changedTime = options.minutes !== controller.options.minutes || options.increment !== controller.options.increment;
      const changedPlayers = options.mode !== preferences.mode ||
        (options.mode === 'computer' && options.humanColor !== preferences.humanColor);
      preferences = {
        coordinates: options.coordinates, legalHints: options.legalHints,
        mode: options.mode, humanColor: options.humanColor, level: options.level
      };
      players = createPlayers(preferences, engine);
      writeStorage(SETTINGS_KEY, preferences);
      scene?.setCoordinates(preferences.coordinates);
      if (changedTime || changedPlayers) newGame({ minutes: options.minutes, increment: options.increment });
      else refresh();
      ui.closeSettings();
    },
    resume,
    undo() {
      cancelHint();
      cancelComputer();
      if (preferences.mode === 'computer' &&
          !controller.history().some((move) => move.color === preferences.humanColor)) {
        scheduleComputer();
        return;
      }
      if (!controller.undo()) { scheduleComputer(); return; }
      while (preferences.mode === 'computer' && !players.isHuman(controller.chess.turn())) {
        if (!controller.undo()) break;
      }
      clearSelection();
      focus = null;
      scene?.setPosition(controller.board());
      refresh();
      save();
      scheduleComputer();
    },
    restart() {
      if (!controller.outcome && !pause()) return;
      ui.confirm('Iniciar nova partida?', 'O histórico atual será substituído.', 'Nova partida', () => newGame());
    },
    resign() {
      if (controller.outcome) return;
      if (!pause()) return;
      ui.confirm('Confirmar desistência?', 'O jogador da vez concede a vitória ao adversário.', 'Render-se', () => {
        controller.resign();
        clearSelection();
        refresh();
        save();
      });
    },
    draw() {
      if (controller.outcome) return;
      if (!pause()) return;
      ui.draw(controller.canClaimDraw());
    },
    agreeDraw() {
      controller.draw();
      clearSelection();
      refresh();
      save();
    },
    claimDraw() {
      controller.draw(true);
      clearSelection();
      refresh();
      save();
    },
    claimMove(text) {
      const move = parseMove(text);
      if (!move || !controller.claimAfter(move.from, move.to, move.promotion)) return false;
      clearSelection();
      refresh();
      save();
      return true;
    },
    promote(type) {
      const move = pending;
      pending = null;
      ui.closePromotion();
      if (move) play(move.from, move.to, type);
    },
    promotionClosed() { pending = null; },
    coordinateMove(text) {
      if (review || !players.isHuman(controller.chess.turn())) return false;
      const move = parseMove(text);
      if (!move) { ui.message('Use origem e destino, por exemplo e2e4.'); return false; }
      return attempt(move.from, move.to, move.promotion);
    },
    exportPgn() {
      const blob = new Blob([controller.pgn()], { type: 'application/x-chess-pgn' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'partida-xadrez-3d.pgn';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    zoom: (factor) => scene?.zoom(factor),
    flip: () => scene?.flip(),
    resetView: orientForPlayer
  });

  const removeHandler = scene ? createMoveHandler($('#scene'), scene, {
    canDrag: (square) => !review && !controller.outcome && players.isHuman(controller.chess.turn()) &&
      controller.chess.get(square)?.color === controller.chess.turn(),
    onSquare,
    onDragStart: select,
    onDrop(from, to) {
      if (review) return;
      if (to && from !== to) attempt(from, to);
      else refresh();
    },
    onFocusSquare(square) { if (!review) { focus = square; refresh(); } }
  }) : () => {};

  study.bind({
    async hint() {
      if (review || controller.outcome || !players.isHuman(controller.chess.turn()) || hintTask) return;
      cancelHint();
      const task = new AbortController();
      hintTask = task;
      ui.message('Calculando uma dica…');
      try {
        const result = await engine.search(controller.chess.fen(), { skill: 20, time: 1000, signal: task.signal });
        if (task.signal.aborted || !result.move) return;
        const move = controller.legalMoves(result.move.from).find((candidate) =>
          candidate.to === result.move.to && candidate.promotion === result.move.promotion);
        if (!move) return;
        hint = result.move;
        indicators();
        ui.message('Dica do motor · ' + notation(move.san) + ' (' + move.from + '–' + move.to + ').');
      } catch (error) {
        if (!task.signal.aborted) ui.message('Não foi possível calcular a dica. Tente novamente.');
      } finally {
        if (hintTask === task) hintTask = null;
      }
    },
    async analyze() {
      if (!controller.history().length || review) return;
      if (!controller.outcome && !pause()) return;
      cancelHint();
      const history = controller.history().slice();
      const task = new AbortController();
      analysisTask = task;
      study.openAnalysis();
      try {
        const rows = await analyzeGame(engine, history, history[0].before, {
          signal: task.signal, onProgress: (done, total) => study.progress(done, total)
        });
        if (!task.signal.aborted) study.results(rows, startReview, Boolean(scene));
      } catch (error) {
        if (!task.signal.aborted) study.analysisError();
      }
    },
    closeAnalysis() {
      analysisTask?.abort();
      analysisTask = null;
      if (!review) resume();
    },
    retry() { scheduleComputer(); },
    navigate(delta) {
      if (!review) return;
      review.index = Math.max(0, Math.min(review.history.length, review.index + delta));
      renderReview();
    },
    exitReview() {
      review = null;
      study.exitReview();
      $('#game-panel').inert = false;
      $('.header-actions').inert = false;
      scene?.setPosition(controller.board());
      refresh();
      resume();
    }
  });

  function startReview(index) {
    review = { index, history: controller.history().slice() };
    $('#analysis-dialog').close();
    $('#game-panel').inert = true;
    $('.header-actions').inert = true;
    renderReview();
  }

  function renderReview() {
    if (!review) return;
    const fen = review.index ? review.history[review.index - 1].after : review.history[0].before;
    const position = new Chess(fen);
    scene?.setPosition(position.board());
    scene?.setIndicators({
      last: review.index ? review.history[review.index - 1] : null,
      check: position.isCheck() ? position.findPiece({ type: 'k', color: position.turn() })[0] : null
    });
    study.review(review.index, review.history.length);
  }

  refresh();
  scheduleComputer();
  const interval = setInterval(() => {
    if (suspended) return;
    const wasFinished = Boolean(controller.outcome);
    controller.tick();
    if (!wasFinished && controller.outcome) finishTimeout();
    ui.updateClock(controller);
    if (controller.options.minutes && !controller.paused && !controller.outcome) {
      const second = Math.floor(controller.remaining[controller.chess.turn()] / 1000);
      if (second !== lastSavedSecond) { lastSavedSecond = second; save(); }
    }
  }, 200);

  function onPageHide() { controller.tick(); save(); }
  window.addEventListener('pagehide', onPageHide);

  return {
    pauseForAudio() { if (!controller.outcome) pause(); },
    resumeAfterAudio() { resume(); },
    suspend() {
      suspended = true;
      cancelComputer();
      cancelHint();
      analysisTask?.abort();
      review = null;
      study.exitReview();
      $('#game-panel').inert = false;
      $('.header-actions').inert = false;
      document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
      controller.pause();
      clearSelection();
      save();
    },
    activate() {
      suspended = false;
      scene?.setPosition(controller.board());
      orientForPlayer();
      resume();
    },
    startNew(options) {
      suspended = false;
      preferences = { ...preferences, mode: options.mode, humanColor: options.humanColor, level: options.level };
      players = createPlayers(preferences, engine);
      writeStorage(SETTINGS_KEY, preferences);
      scene?.setCoordinates(preferences.coordinates);
      newGame({ minutes: options.minutes, increment: options.minutes ? options.increment : 0 });
    },
    dispose() {
      onPageHide();
      cancelComputer();
      cancelHint();
      analysisTask?.abort();
      engine.dispose();
      clearInterval(interval);
      window.removeEventListener('pagehide', onPageHide);
      removeHandler();
    }
  };
}
