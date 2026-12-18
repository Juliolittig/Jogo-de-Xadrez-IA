import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { DataTexture, Box3 } from 'three';
import { createPieces } from '../src/core/Pieces.js';

test('as 32 peças correspondem à posição inicial do Chess.js', () => {
  const texture = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const pieces = createPieces([texture, texture]);
  const chess = new Chess();
  assert.equal(pieces.group.children.length, 32);
  const squares = new Set();

  for (const piece of pieces.group.children) {
    const { square, type, color } = piece.userData;
    const expected = chess.get(square);
    assert.ok(expected, square);
    assert.equal(type, expected.type, square);
    assert.equal(color, expected.color, square);
    assert.ok(!squares.has(square), square);
    squares.add(square);
    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]);
    assert.equal(piece.position.x, file - 3.5);
    assert.equal(piece.position.z, 4.5 - rank);
    const bounds = new Box3().setFromObject(piece);
    assert.ok(!bounds.isEmpty(), square);
    assert.ok(Number.isFinite(bounds.max.y), square);
    assert.ok(bounds.min.y >= 0.07, square);
  }

  pieces.dispose();
  texture.dispose();
});

test('cada tipo usa geometria compartilhada entre peças iguais', () => {
  const texture = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const pieces = createPieces([texture, texture]);
  const pawns = pieces.group.children.filter((piece) => piece.userData.type === 'p');
  assert.equal(pawns.length, 16);
  assert.equal(pawns[0].children[0].geometry, pawns[1].children[0].geometry);
  pieces.dispose();
  texture.dispose();
});
