// Verifica uma promoção protegida e procura planos contra todas as respostas legais.
export function safePromotion(chess, move) {
  if (!move.promotion) return false;
  chess.move(move);
  const safe = !chess.isStalemate() && !chess.isInsufficientMaterial() &&
    !chess.moves({ verbose: true }).some((reply) => reply.to === move.to && reply.captured);
  chess.undo();
  return safe;
}

export function promotionKeys(chess, color = chess.turn(), turns = 2) {
  const memo = new Map();
  function canForce(left) {
    if (left <= 0) return false;
    const key = chess.fen().split(' ').slice(0, 4).join(' ') + ':' + left;
    if (memo.has(key)) return memo.get(key);
    const moves = chess.moves({ verbose: true });
    if (!moves.length) return false;
    const own = chess.turn() === color;
    const result = own ? moves.some((move) => succeeds(move, left))
      : moves.every((move) => {
        chess.move(move);
        const wins = canForce(left);
        chess.undo();
        return wins;
      });
    memo.set(key, result);
    return result;
  }
  function succeeds(move, left) {
    if (move.promotion) return safePromotion(chess, move);
    if (left <= 1) return false;
    chess.move(move);
    const wins = canForce(left - 1);
    chess.undo();
    return wins;
  }
  if (chess.turn() !== color) return [];
  return chess.moves({ verbose: true }).filter((move) => succeeds(move, turns))
    .map(({ from, to, promotion }) => ({ from, to, promotion }));
}

export function promotionDefense(chess, color, turns) {
  return chess.moves({ verbose: true }).map((move) => {
    chess.move(move);
    const count = promotionKeys(chess, color, turns).length;
    chess.undo();
    return { move, count };
  }).sort((a, b) => a.count - b.count || a.move.san.localeCompare(b.move.san))[0]?.move;
}
