import test from 'node:test';
import assert from 'node:assert/strict';
import { ChessController } from '../src/chess/ChessController.js';
import { squarePosition, positionSquare } from '../src/core/BoardCoordinates.js';

function play(controller, moves) {
  return moves.split(' ').map((text) => {
    const move = controller.move(text.slice(0, 2), text.slice(2, 4), text[4]);
    assert.ok(move, text);
    return move;
  });
}

test('valida lances e desfaz sem permitir movimentos ilegais', () => {
  const game = new ChessController();
  assert.equal(game.legalMoves('e2').length, 2);
  assert.equal(game.move('e2', 'e5'), null);
  play(game, 'e2e4 e7e5');
  assert.equal(game.chess.turn(), 'w');
  assert.equal(game.undo(), true);
  assert.equal(game.chess.turn(), 'b');
  assert.equal(game.chess.get('e7').type, 'p');
});

test('roque e en passant são validados pelo Chess.js', () => {
  const castle = new ChessController();
  const moves = play(castle, 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1g1');
  assert.ok(moves.at(-1).flags.includes('k'));
  assert.equal(castle.chess.get('f1').type, 'r');
  const ep = new ChessController();
  const captures = play(ep, 'e2e4 a7a6 e4e5 d7d5 e5d6');
  assert.ok(captures.at(-1).flags.includes('e'));
  assert.equal(ep.chess.get('d5'), undefined);
  assert.equal(ep.chess.get('d6').color, 'w');
});

test('promoção exige escolha e aceita subpromoção', () => {
  const game = new ChessController();
  game.reset({ fen: '7k/P7/8/8/8/8/8/7K w - - 0 1' });
  assert.equal(game.legalMoves('a7').length, 4);
  assert.equal(game.move('a7', 'a8'), null);
  assert.ok(game.move('a7', 'a8', 'n'));
  assert.equal(game.chess.get('a8').type, 'n');
  assert.equal(game.outcome.type, 'material');
});

test('identifica mate, afogamento e material insuficiente', () => {
  const game = new ChessController();
  play(game, 'f2f3 e7e5 g2g4 d8h4');
  assert.deepEqual(game.outcome, { type: 'checkmate', winner: 'b' });
  assert.equal(game.move('a2', 'a3'), null);
  game.reset({ fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1' });
  assert.equal(game.outcome.type, 'stalemate');
  game.reset({ fen: '7k/8/8/8/8/8/8/7K w - - 0 1' });
  assert.equal(game.outcome.type, 'material');
});

test('repetição tripla pode ser reivindicada e quíntupla encerra a partida', () => {
  const game = new ChessController();
  const cycle = 'g1f3 g8f6 f3g1 f6g8';
  play(game, cycle + ' ' + cycle);
  assert.equal(game.canClaimDraw(), true);
  assert.equal(game.outcome, null);
  play(game, cycle + ' ' + cycle);
  assert.equal(game.outcome.type, 'fivefold');
  assert.equal(game.undo(), true);
  assert.equal(game.outcome, null);
});

test('reivindicação por lance anunciado não modifica a posição', () => {
  const game = new ChessController();
  play(game, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1');
  const before = game.chess.fen();
  assert.equal(game.canClaimDraw(), false);
  assert.equal(game.canClaimAfter('f6', 'g8'), true);
  assert.equal(game.claimAfter('f6', 'g8'), true);
  assert.equal(game.chess.fen(), before);
  assert.equal(game.outcome.type, 'claim');
});

test('regras de 50 e 75 lances e precedência do mate', () => {
  const game = new ChessController();
  game.reset({ fen: '7k/8/8/8/8/8/R7/7K w - - 100 60' });
  assert.equal(game.canClaimDraw(), true);
  assert.equal(game.outcome, null);
  game.reset({ fen: '7k/8/8/8/8/8/R7/7K w - - 150 80' });
  assert.equal(game.outcome.type, 'seventy-five');
  game.reset({ fen: '7k/6Q1/6K1/8/8/8/8/8 b - - 150 80' });
  assert.equal(game.outcome.type, 'checkmate');
});

test('relógio, incremento, pausa, desfazer e tempo esgotado', () => {
  let now = 0;
  const game = new ChessController(() => now);
  game.reset({ minutes: 1, increment: 2 });
  now = 5000;
  play(game, 'e2e4');
  assert.equal(game.remaining.w, 57000);
  now = 8000;
  game.pause();
  assert.equal(game.remaining.b, 57000);
  now = 20000;
  game.tick();
  assert.equal(game.remaining.b, 57000);
  game.resume();
  now = 21000;
  assert.equal(game.undo(), true);
  assert.equal(game.chess.turn(), 'w');
  now = 80000;
  game.tick();
  assert.equal(game.outcome.type, 'timeout');
  assert.equal(game.outcome.winner, 'b');
});

test('salva e restaura posição, histórico, relógios e resultado', () => {
  const game = new ChessController(() => 0);
  game.reset({ minutes: 5, increment: 2 });
  play(game, 'e2e4 e7e5 g1f3');
  game.resign();
  const restored = new ChessController(() => 100);
  restored.restore(JSON.parse(JSON.stringify(game.snapshot())));
  assert.equal(restored.chess.fen(), game.chess.fen());
  assert.deepEqual(restored.remaining, game.remaining);
  assert.deepEqual(restored.outcome, game.outcome);
  assert.equal(restored.undo(), true);
  assert.equal(restored.chess.turn(), 'w');
  assert.throws(() => restored.restore({ version: 1 }));
});

test('coordenadas 3D correspondem às 64 casas', () => {
  for (const file of 'abcdefgh') {
    for (let rank = 1; rank <= 8; rank++) {
      const square = file + rank;
      const { x, z } = squarePosition(square);
      assert.equal(positionSquare(x, z), square);
    }
  }
  assert.equal(positionSquare(4.1, 0), null);
});

test('queda de tempo sem material adversário resulta em empate', () => {
  let now = 0;
  const game = new ChessController(() => now);
  game.reset({ minutes: 1, fen: '7k/8/8/8/8/8/r7/7K b - - 0 1' });
  now = 60001;
  game.tick();
  assert.deepEqual(game.outcome, { type: 'timeout-draw', winner: null });
});

test('PGN inclui o resultado de desistência e acordo', () => {
  const game = new ChessController();
  play(game, 'e2e4');
  game.resign();
  assert.match(game.pgn(), /\[Result "1-0"\]/);
  assert.match(game.pgn(), /0-1|1-0$/);
  game.undo();
  game.draw();
  assert.match(game.pgn(), /\[Result "1\/2-1\/2"\]/);
  assert.match(game.pgn(), /1\/2-1\/2$/);
});
