import { Chess } from 'chess.js';

// O motor avalia a posição do aluno e compara com sua busca inicial.
function value(score) {
  if (!score) return null;
  if (score.type === 'mate') return Math.sign(score.value || 1) * (100000 - Math.abs(score.value));
  return score.value;
}

export class PositionCoach {
  constructor(engine, fen) {
    this.engine = engine;
    this.fen = fen;
    this.baseline = null;
    this.abort = new AbortController();
  }

  async start() {
    if (!this.baseline) {
      const result = await this.engine.search(this.fen, { skill: 20, time: 1200, signal: this.abort.signal });
      if (!result.move || !result.info?.score) throw new Error('Avaliação indisponível.');
      this.baseline = result;
    }
    return this.baseline;
  }

  async assess(move) {
    const baseline = await this.start();
    if (move.from === baseline.move.from && move.to === baseline.move.to && move.promotion === baseline.move.promotion) {
      return { accepted: true, loss: 0 };
    }
    const chess = new Chess(this.fen);
    chess.move(move);
    let after;
    if (chess.isCheckmate()) after = 100000;
    else if (chess.isStalemate() || chess.isInsufficientMaterial()) after = 0;
    else {
      const result = await this.engine.search(chess.fen(), { skill: 20, time: 1200, signal: this.abort.signal });
      const score = value(result.info?.score);
      if (score === null) throw new Error('Avaliação indisponível.');
      after = -score;
    }
    const before = value(baseline.info.score);
    if (before === null) throw new Error('Avaliação indisponível.');
    const loss = Math.max(0, before - after);
    return { accepted: loss <= 90, loss };
  }

  line() {
    if (!this.baseline?.info?.pv) return '';
    const chess = new Chess(this.fen);
    const san = [];
    for (const uci of this.baseline.info.pv.slice(0, 6)) {
      try {
        const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
        san.push(move.san);
      } catch { break; }
    }
    return san.join(' · ');
  }

  cancel() { this.abort.abort(); }
}
