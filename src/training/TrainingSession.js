import { Chess } from 'chess.js';
import { objectiveMoves, satisfiesGoal } from './Exercises.js';
import { promotionKeys, promotionDefense, safePromotion } from './PromotionStudy.js';

const matches = (a, b) => a.from === b.from && a.to === b.to && (a.promotion ?? '') === (b.promotion ?? '');

// Entre as defesas legais, escolhe a que deixa menos opções de mate.
export function mateDefense(chess) {
  return chess.moves({ verbose: true }).map((reply) => {
    chess.move(reply);
    const count = chess.moves().filter((san) => san.endsWith('#')).length;
    chess.undo();
    return { reply, count };
  }).sort((a, b) => a.count - b.count || a.reply.san.localeCompare(b.reply.san))[0]?.reply;
}

export class TrainingSession {
  constructor(exercise) {
    this.exercise = exercise;
    this.chess = new Chess(exercise.fen);
    this.keys = objectiveMoves(exercise);
    this.phase = 0;
    this.done = false;
  }

  legalMove(from, to, promotion) {
    return this.chess.moves({ square: from, verbose: true }).find((move) =>
      move.to === to && (!move.promotion || move.promotion === (promotion || 'q')));
  }

  hints() {
    if (this.phase && this.exercise.goal === 'escort') return promotionKeys(this.chess, this.chess.turn(), 1);
    if (this.phase && this.exercise.goal === 'mate2') {
      return this.chess.moves({ verbose: true }).filter((move) => move.san.endsWith('#'));
    }
    return this.keys;
  }

  play(move, positionAccepted = false) {
    if (this.done || !move) return { status: 'illegal' };
    const goal = this.exercise.goal;
    const correct = goal === 'position' ? positionAccepted
      : goal === 'mate2' ? (this.phase ? move.san.endsWith('#') : this.keys.some((key) => matches(key, move)))
      : goal === 'escort' ? (this.phase ? safePromotion(this.chess, move) : this.keys.some((key) => matches(key, move)))
      : satisfiesGoal(this.chess, move, this.exercise);
    if (!correct) return { status: 'incorrect' };
    const played = this.chess.move(move);
    const boardAfterPlayer = this.chess.board();
    if (goal === 'mate2' && !this.phase && !this.chess.isCheckmate()) {
      this.phase = 1;
      const defense = mateDefense(this.chess);
      const reply = defense ? this.chess.move(defense) : null;
      return { status: 'continue', move: played, boardAfterPlayer, reply, board: this.chess.board() };
    }
    if (goal === 'escort' && !played.promotion && !this.phase) {
      this.phase = 1;
      const defense = promotionDefense(this.chess, played.color, 1);
      const reply = defense ? this.chess.move(defense) : null;
      return { status: 'continue', move: played, boardAfterPlayer, reply, board: this.chess.board() };
    }
    this.done = true;
    return { status: 'solved', move: played, boardAfterPlayer };
  }
}
