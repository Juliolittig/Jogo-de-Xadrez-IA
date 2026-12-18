import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { exercises, objectiveMoves, satisfiesGoal } from '../src/training/Exercises.js';
import { TrainingSession } from '../src/training/TrainingSession.js';
import { safePromotion } from '../src/training/PromotionStudy.js';
import { updateRecord } from '../src/training/TrainingProgress.js';
import { PositionCoach } from '../src/training/PositionCoach.js';
import { chartValue } from '../src/interface/EvaluationChart.js';

test('currículo tem posições válidas e objetivos verificáveis', () => {
  assert.equal(new Set(exercises.map((e) => e.id)).size, exercises.length);
  for (const exercise of exercises) {
    const chess = new Chess(exercise.fen);
    const opponent = chess.turn() === 'w' ? 'b' : 'w';
    const opponentKing = chess.findPiece({ type: 'k', color: opponent })[0];
    assert.equal(chess.isAttacked(opponentKing, chess.turn()), false, exercise.title);
    assert.ok(chess.moves().length, exercise.title);
    if (exercise.goal === 'position') continue;
    const keys = objectiveMoves(exercise);
    assert.ok(keys.length, exercise.title);
    for (const key of keys) {
      const position = new Chess(exercise.fen);
      const move = position.move(key);
      if (exercise.goal === 'mate2') {
        if (position.isCheckmate()) continue;
        const replies = position.moves();
        assert.ok(replies.length, exercise.title);
        for (const reply of replies) {
          position.move(reply);
          assert.ok(position.moves().some((san) => san.endsWith('#')), exercise.title);
          position.undo();
        }
      } else if (exercise.goal === 'escort' && !move.promotion) {
        for (const reply of position.moves()) {
          position.move(reply);
          assert.ok(position.moves({ verbose: true }).some((m) => safePromotion(position, m)), exercise.title);
          position.undo();
        }
      } else assert.ok(satisfiesGoal(chess, chess.moves({ verbose: true }).find((m) =>
        m.from === key.from && m.to === key.to && m.promotion === key.promotion), exercise), exercise.title);
    }
  }
});

test('cálculo e finais apresentam a resposta adversária e concluem a sequência', () => {
  for (const goal of ['mate2', 'escort']) {
    const exercise = exercises.find((e) => e.goal === goal);
    const session = new TrainingSession(exercise);
    const first = session.keys[0];
    const result = session.play(session.legalMove(first.from, first.to, first.promotion));
    assert.equal(result.status, 'continue');
    assert.ok(result.reply);
    const final = session.hints()[0];
    assert.ok(final);
    assert.equal(session.play(session.legalMove(final.from, final.to, final.promotion)).status, 'solved');
    assert.equal(session.done, true);
  }
});

test('revisão retorna erros cedo e amplia o intervalo após acertos', () => {
  const wrong = updateRecord({}, false, 1000);
  assert.equal(wrong.dueAt, 1000);
  const retry = updateRecord(wrong, true, 2000);
  assert.equal(retry.dueAt, 602000);
  const next = updateRecord(retry, true, 3000);
  assert.equal(next.dueAt, 3000 + 3 * 86400000);
  assert.equal(next.errors, 1);
});

test('avaliação posicional compara a perspectiva do jogador', async () => {
  const engine = { async search(fen) {
    const chess = new Chess(fen);
    return chess.turn() === 'w'
      ? { move: { from: 'e2', to: 'e4' }, info: { score: { type: 'cp', value: 30 }, pv: ['e2e4'] } }
      : { move: { from: 'e7', to: 'e5' }, info: { score: { type: 'cp', value: 80 } } };
  } };
  const coach = new PositionCoach(engine, new Chess().fen());
  const chess = new Chess();
  assert.equal((await coach.assess(chess.move('e4'))).accepted, true);
  chess.undo();
  assert.deepEqual(await coach.assess(chess.move('a3')), { accepted: false, loss: 110 });
  assert.equal(coach.line(), 'e4');
  coach.cancel();
});

test('o gráfico limita avaliações e preserva a perspectiva branca', () => {
  assert.equal(chartValue(null), null);
  assert.equal(chartValue({ type: 'cp', value: 125 }), 1.25);
  assert.equal(chartValue({ type: 'cp', value: -900 }), -6);
  assert.equal(chartValue({ type: 'mate', value: 3 }), 6);
  assert.equal(chartValue({ type: 'mate', value: -2 }), -6);
});
