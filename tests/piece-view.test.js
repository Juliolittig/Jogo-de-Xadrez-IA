import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { DataTexture } from 'three';
import { createPieces } from '../src/core/Pieces.js';
import { createPieceView } from '../src/core/PieceView.js';
import { Players } from '../src/chess/Players.js';

function setup(fen) {
  const chess = fen ? new Chess(fen) : new Chess();
  const map = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const pieces = createPieces([map, map], false);
  const view = createPieceView(pieces);
  view.build(chess.board());
  return {
    chess, view, pieces,
    move(from, to, promotion) { view.apply(chess.move({ from, to, promotion }), false); },
    at(square) { return pieces.group.children.find((piece) => piece.userData.square === square); },
    dispose() { pieces.dispose(); map.dispose(); }
  };
}

test('a cena acompanha roque, captura e en passant', () => {
  const game = setup();
  for (const move of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'e1g1']) {
    game.move(move.slice(0, 2), move.slice(2));
  }
  assert.equal(game.at('g1').userData.type, 'k');
  assert.equal(game.at('f1').userData.type, 'r');
  assert.equal(game.at('e1'), undefined);
  game.dispose();

  const ep = setup();
  for (const move of ['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6']) {
    ep.move(move.slice(0, 2), move.slice(2));
  }
  assert.equal(ep.at('d5'), undefined);
  assert.equal(ep.at('d6').userData.color, 'w');
  assert.equal(ep.pieces.group.children.length, 31);
  ep.dispose();
});

test('a cena substitui o peão promovido', () => {
  const game = setup('7k/P7/8/8/8/8/8/7K w - - 0 1');
  game.move('a7', 'a8', 'r');
  assert.equal(game.at('a7'), undefined);
  assert.equal(game.at('a8').userData.type, 'r');
  game.dispose();
});

test('jogadores locais e automáticos usam a mesma interface', async () => {
  const players = new Players({ b: {
    kind: 'computer',
    async chooseMove({ fen, signal }) {
      assert.ok(fen);
      assert.equal(signal.aborted, false);
      return { from: 'e7', to: 'e5' };
    }
  } });
  assert.equal(players.isHuman('w'), true);
  assert.equal(players.isHuman('b'), false);
  assert.deepEqual(await players.chooseMove('b', { fen: 'posição', signal: new AbortController().signal }),
    { from: 'e7', to: 'e5' });
});
