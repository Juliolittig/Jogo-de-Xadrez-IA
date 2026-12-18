import { Players } from './Players.js';
import { LEVELS } from './StockfishEngine.js';

export function createPlayers(settings, engine) {
  if (settings.mode !== 'computer') return new Players();
  const human = settings.humanColor === 'b' ? 'b' : 'w';
  const computer = human === 'w' ? 'b' : 'w';
  const level = LEVELS[settings.level] ?? LEVELS[1];
  const player = {
    kind: 'computer',
    async chooseMove({ fen, signal }) {
      const result = await engine.search(fen, { skill: level.skill, time: level.time, signal });
      return result.move;
    }
  };
  return new Players({ [human]: { kind: 'human' }, [computer]: player });
}
