export function squarePosition(square) {
  return { x: square.charCodeAt(0) - 97 - 3.5, z: 4.5 - Number(square[1]) };
}

export function positionSquare(x, z) {
  const file = Math.floor(x + 4);
  const rank = 8 - Math.floor(z + 4);
  if (file < 0 || file > 7 || rank < 1 || rank > 8) return null;
  return 'abcdefgh'[file] + rank;
}
