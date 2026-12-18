import { squarePosition } from './BoardCoordinates.js';

export function createPieceView(pieces) {
  const bySquare = new Map();
  let animations = [];

  function place(piece, square) {
    const { x, z } = squarePosition(square);
    piece.position.set(x, 0.081, z);
    piece.userData.square = square;
    bySquare.set(square, piece);
    pieces.group.add(piece);
  }

  function build(board) {
    animations = [];
    bySquare.clear();
    pieces.group.clear();
    for (const cell of board.flat()) {
      if (!cell) continue;
      const piece = pieces.createPiece(cell.type, cell.color);
      if (cell.type === 'n' && cell.square[0] === 'b') piece.rotation.y = Math.PI;
      place(piece, cell.square);
    }
  }

  function finish() {
    for (const animation of animations) animation.piece.position.copy(animation.to);
    const changed = animations.length > 0;
    animations = [];
    return changed;
  }

  function apply(move, animate = true) {
    finish();
    const piece = bySquare.get(move.from);
    if (!piece) return;
    const capturedSquare = move.flags.includes('e') ? move.to[0] + move.from[1] : move.to;
    const captured = bySquare.get(capturedSquare);
    if (captured) {
      pieces.group.remove(captured);
      bySquare.delete(capturedSquare);
    }

    function relocate(object, from, to) {
      const start = object.position.clone();
      bySquare.delete(from);
      place(object, to);
      if (animate) {
        const end = object.position.clone();
        object.position.copy(start);
        animations.push({ piece: object, from: start, to: end, start: performance.now() });
      }
    }

    bySquare.delete(move.from);
    if (move.promotion) {
      pieces.group.remove(piece);
      const promoted = pieces.createPiece(move.promotion, move.color);
      relocate(promoted, move.from, move.to);
      if (animate) animations[animations.length - 1].from.copy(piece.position);
    } else {
      relocate(piece, move.from, move.to);
    }

    if (move.piece === 'k' && Math.abs(move.to.charCodeAt(0) - move.from.charCodeAt(0)) === 2) {
      const rank = move.from[1];
      const kingSide = move.to[0] === 'g';
      const from = (kingSide ? 'h' : 'a') + rank;
      const to = (kingSide ? 'f' : 'd') + rank;
      const rook = bySquare.get(from);
      if (rook) relocate(rook, from, to);
    }
  }

  function update(time) {
    animations = animations.filter(({ piece, from, to, start }) => {
      const t = Math.min(1, (time - start) / 260);
      const eased = t * t * (3 - 2 * t);
      piece.position.lerpVectors(from, to, eased);
      piece.position.y += Math.sin(Math.PI * t) * 0.12;
      return t < 1;
    });
    return animations.length > 0;
  }

  function preview(square, point) {
    const piece = bySquare.get(square);
    if (piece) piece.position.set(point.x, 0.35, point.z);
  }

  function restore(square) {
    const piece = bySquare.get(square);
    if (!piece) return;
    const { x, z } = squarePosition(square);
    piece.position.set(x, 0.081, z);
  }

  return {
    build, apply, update, finish, preview, restore,
    group: pieces.group,
    squareOf(object) {
      while (object && object !== pieces.group) {
        if (object.userData.square) return object.userData.square;
        object = object.parent;
      }
      return null;
    }
  };
}
