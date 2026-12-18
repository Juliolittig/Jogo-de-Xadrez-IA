import { Chess } from 'chess.js';

const opposite = (color) => color === 'w' ? 'b' : 'w';
const positionKey = (fen) => fen.split(' ').slice(0, 4).join(' ');

// O relógio usa tempo monotônico e desconta o tempo antes de cada jogada.
export class ChessController {
  constructor(now = () => performance.now()) {
    this.now = now;
    this.reset();
  }

  reset({ minutes = 0, increment = 0, fen } = {}) {
    this.chess = fen ? new Chess(fen) : new Chess();
    this.options = { minutes, increment };
    this.remaining = { w: minutes * 60000, b: minutes * 60000 };
    this.clockHistory = [];
    this.moves = [];
    this.outcome = null;
    this.paused = false;
    this.lastTick = this.now();
    this.updateOutcome();
  }

  tick() {
    const now = this.now();
    if (!this.outcome && !this.paused && this.options.minutes > 0) {
      const color = this.chess.turn();
      this.remaining[color] = Math.max(0, this.remaining[color] - Math.max(0, now - this.lastTick));
      if (this.remaining[color] === 0) {
        const winner = opposite(color);
        this.outcome = this.canPossiblyMate(winner)
          ? { type: 'timeout', winner }
          : { type: 'timeout-draw', winner: null };
      }
    }
    this.lastTick = now;
    return this.outcome;
  }

  canPossiblyMate(color) {
    const pieces = this.chess.board().flat().filter(Boolean);
    const own = pieces.filter((piece) => piece.color === color && piece.type !== 'k');
    const others = pieces.filter((piece) => piece.color !== color && piece.type !== 'k');
    if (!own.length || this.chess.isInsufficientMaterial()) return false;
    if (own.some((piece) => ['p', 'r', 'q'].includes(piece.type))) return true;
    if (own.length === 1 && others.length === 0) return false;
    return true;
  }

  pause() {
    this.tick();
    this.paused = true;
  }

  resume() {
    this.lastTick = this.now();
    this.paused = false;
  }

  legalMoves(square) {
    if (this.outcome) return [];
    return this.chess.moves({ square, verbose: true });
  }

  move(from, to, promotion) {
    this.tick();
    if (this.outcome) return null;
    const candidate = this.legalMoves(from).find((move) =>
      move.to === to && (move.promotion ?? undefined) === (promotion ?? undefined));
    if (!candidate) return null;
    this.clockHistory.push({ ...this.remaining });
    const move = this.chess.move({ from, to, ...(promotion ? { promotion } : {}) });
    this.moves = [...this.moves, move];
    if (this.options.minutes > 0) this.remaining[move.color] += this.options.increment * 1000;
    this.lastTick = this.now();
    this.updateOutcome();
    return move;
  }

  updateOutcome() {
    if (this.chess.isCheckmate()) {
      this.outcome = { type: 'checkmate', winner: opposite(this.chess.turn()) };
    } else if (this.chess.isStalemate()) {
      this.outcome = { type: 'stalemate', winner: null };
    } else if (this.chess.isInsufficientMaterial()) {
      this.outcome = { type: 'material', winner: null };
    } else if (Number(this.chess.fen().split(' ')[4]) >= 150) {
      this.outcome = { type: 'seventy-five', winner: null };
    } else if (this.repetitionCount() >= 5) {
      this.outcome = { type: 'fivefold', winner: null };
    }
  }

  repetitionCount() {
    const history = this.moves;
    const current = positionKey(this.chess.fen());
    const positions = history.length
      ? [history[0].before, ...history.map((move) => move.after)]
      : [this.chess.fen()];
    return positions.filter((fen) => positionKey(fen) === current).length;
  }

  canClaimDraw() {
    return !this.outcome && (this.chess.isThreefoldRepetition() || this.chess.isDrawByFiftyMoves());
  }

  draw(claim = false) {
    this.tick();
    if (this.outcome || (claim && !this.canClaimDraw())) return false;
    this.outcome = { type: claim ? 'claim' : 'agreement', winner: null };
    return true;
  }

  canClaimAfter(from, to, promotion) {
    if (this.outcome) return false;
    const candidate = this.legalMoves(from).find((move) =>
      move.to === to && (move.promotion ?? undefined) === (promotion ?? undefined));
    if (!candidate) return false;
    this.chess.move({ from, to, ...(promotion ? { promotion } : {}) });
    const valid = this.chess.isThreefoldRepetition() || this.chess.isDrawByFiftyMoves();
    this.chess.undo();
    return valid;
  }

  claimAfter(from, to, promotion) {
    this.tick();
    if (!this.canClaimAfter(from, to, promotion)) return false;
    this.outcome = { type: 'claim', winner: null };
    return true;
  }

  resign() {
    this.tick();
    if (this.outcome) return false;
    this.outcome = { type: 'resign', winner: opposite(this.chess.turn()) };
    return true;
  }

  snapshot() {
    const history = this.history();
    return {
      version: 1,
      initialFen: history[0]?.before ?? this.chess.fen(),
      moves: history.map(({ from, to, promotion }) => ({ from, to, ...(promotion ? { promotion } : {}) })),
      options: { ...this.options },
      remaining: { ...this.remaining },
      clockHistory: this.clockHistory.map((clock) => ({ ...clock })),
      outcome: this.outcome ? { ...this.outcome } : null
    };
  }

  restore(data) {
    if (data?.version !== 1 || !Array.isArray(data.moves) || !data.options ||
        !Number.isFinite(data.options.minutes) || data.options.minutes < 0 ||
        !Number.isFinite(data.options.increment) || data.options.increment < 0) {
      throw new Error('Partida salva inválida.');
    }
    const chess = new Chess(data.initialFen);
    const moves = data.moves.map((move) => chess.move(move));
    const validClock = (clock) => clock && ['w', 'b'].every((color) =>
      Number.isFinite(clock[color]) && clock[color] >= 0);
    if (!validClock(data.remaining) || !Array.isArray(data.clockHistory) ||
        data.clockHistory.length !== data.moves.length || !data.clockHistory.every(validClock)) {
      throw new Error('Relógios salvos inválidos.');
    }
    this.chess = chess;
    this.moves = moves;
    this.options = { ...data.options };
    this.remaining = { ...data.remaining };
    this.clockHistory = data.clockHistory.map((clock) => ({ ...clock }));
    this.outcome = null;
    this.paused = false;
    this.lastTick = this.now();
    this.updateOutcome();
    const external = ['agreement', 'claim', 'resign', 'timeout', 'timeout-draw'];
    if (!this.outcome && external.includes(data.outcome?.type)) this.outcome = { ...data.outcome };
  }

  undo() {
    const move = this.chess.undo();
    if (!move) return false;
    this.moves = this.moves.slice(0, -1);
    this.remaining = this.clockHistory.pop() ?? this.remaining;
    this.outcome = null;
    this.lastTick = this.now();
    return true;
  }

  history() {
    return this.moves;
  }

  pgn() {
    const result = !this.outcome ? '*' : this.outcome.winner === 'w' ? '1-0'
      : this.outcome.winner === 'b' ? '0-1' : '1/2-1/2';
    return this.chess.pgn()
      .replace(/\[Result "[^"]*"\]/, '[Result "' + result + '"]')
      .replace(/\s(\*|1-0|0-1|1\/2-1\/2)\s*$/, ' ' + result);
  }

  board() {
    return this.chess.board();
  }
}
