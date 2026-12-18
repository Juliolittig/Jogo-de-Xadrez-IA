// Um jogador automático fornece chooseMove(context) e retorna { from, to, promotion? }.
export class Players {
  constructor({ w = { kind: 'human' }, b = { kind: 'human' } } = {}) {
    this.players = { w, b };
  }

  isHuman(color) {
    return this.players[color].kind === 'human';
  }

  async chooseMove(color, context) {
    const player = this.players[color];
    if (this.isHuman(color)) return null;
    if (typeof player.chooseMove !== 'function') throw new Error('Jogador automático sem seletor de lance.');
    return player.chooseMove(context);
  }
}
