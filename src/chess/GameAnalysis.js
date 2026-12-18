import { Chess } from 'chess.js';

// A avaliação do motor é relativa ao lado que joga. Convertemos para a perspectiva branca.
export function whiteScore(score, turn) {
  if (!score) return null;
  return { type: score.type, value: score.value * (turn === 'w' ? 1 : -1) };
}

function numericScore(score) {
  if (!score) return null;
  if (score.type === 'cp') return score.value;
  return Math.sign(score.value || 1) * (100000 - Math.min(999, Math.abs(score.value)));
}

export function classifyLoss(before, after, color) {
  const a = numericScore(before);
  const b = numericScore(after);
  if (a === null || b === null) return { loss: null, label: 'Sem avaliação' };
  const loss = Math.max(0, Math.round((a - b) * (color === 'w' ? 1 : -1)));
  const label = loss >= 250 ? 'Erro grave' : loss >= 120 ? 'Erro' : loss >= 60 ? 'Imprecisão' : 'Bom lance';
  return { loss, label };
}

export function formatEvaluation(score) {
  if (!score) return '—';
  if (score.type === 'mate') return (score.value < 0 ? '−' : '') + 'M' + Math.abs(score.value);
  const pawns = score.value / 100;
  return (pawns > 0 ? '+' : '') + pawns.toFixed(2);
}

// Avalia cada posição uma vez e compara as avaliações antes e depois de cada lance.
export async function analyzeGame(engine, history, initialFen, { signal, onProgress = () => {}, time = 450 } = {}) {
  const positions = [initialFen, ...history.map((move) => move.after)];
  const evaluations = [];
  for (let i = 0; i < positions.length; i++) {
    if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
    const fen = positions[i];
    const chess = new Chess(fen);
    if (chess.isCheckmate()) {
      evaluations.push({ score: { type: 'mate', value: chess.turn() === 'w' ? -0 : 0 }, mateWinner: chess.turn() === 'w' ? 'b' : 'w' });
    } else if (chess.isStalemate() || chess.isInsufficientMaterial()) {
      evaluations.push({ score: { type: 'cp', value: 0 } });
    } else {
      const result = await engine.search(fen, { skill: 20, time, signal });
      evaluations.push({ score: whiteScore(result.info?.score, chess.turn()), best: result.move, depth: result.info?.depth });
    }
    onProgress(i + 1, positions.length);
  }

  // Mate em zero precisa conservar o lado vencedor ao comparar avaliações.
  for (const evaluation of evaluations) {
    if (evaluation.mateWinner) evaluation.score = { type: 'mate', value: evaluation.mateWinner === 'w' ? 1 : -1 };
  }
  return history.map((move, index) => ({
    move, before: evaluations[index], after: evaluations[index + 1],
    ...classifyLoss(evaluations[index].score, evaluations[index + 1].score, move.color)
  }));
}
