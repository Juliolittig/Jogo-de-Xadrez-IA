const $ = (selector) => document.querySelector(selector);
const pieceNames = { p: 'peão', r: 'torre', n: 'cavalo', b: 'bispo', q: 'dama', k: 'rei' };
const resultNames = {
  checkmate: 'Xeque-mate', stalemate: 'Empate por afogamento',
  material: 'Empate por material insuficiente', 'seventy-five': 'Empate pela regra de 75 lances',
  fivefold: 'Empate por repetição quíntupla', claim: 'Empate reivindicado',
  agreement: 'Empate por acordo', resign: 'Desistência',
  timeout: 'Tempo esgotado', 'timeout-draw': 'Tempo esgotado · empate'
};

export function notation(san) {
  const names = { K: 'R', Q: 'D', R: 'T', B: 'B', N: 'C' };
  return san.replace(/^[KQRBN]/, (letter) => names[letter])
    .replace(/=([QRBN])/g, (_, letter) => '=' + names[letter]);
}

export function formatClock(milliseconds) {
  const seconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

export class GameInterface {
  constructor() {
    this.confirmAction = null;
    this.lastHistory = null;
  }

  bind(actions) {
    $('#opponent').addEventListener('click', () => actions.opponent());
    $('#game-mode').addEventListener('change', () => this.toggleComputerOptions());
    $('#settings').addEventListener('click', () => actions.settings());
    $('#undo').addEventListener('click', () => actions.undo());
    $('#restart').addEventListener('click', () => actions.restart());
    $('#draw').addEventListener('click', () => actions.draw());
    $('#resign').addEventListener('click', () => actions.resign());
    $('#export-pgn').addEventListener('click', () => actions.exportPgn());
    $('#zoom-out').addEventListener('click', () => actions.zoom(1.2));
    $('#zoom-in').addEventListener('click', () => actions.zoom(1 / 1.2));
    $('#flip-view').addEventListener('click', () => actions.flip());
    $('#reset-view').addEventListener('click', () => actions.resetView());

    document.querySelectorAll('[data-close]').forEach((button) => {
      button.addEventListener('click', () => document.getElementById(button.dataset.close).close());
    });
    document.querySelectorAll('[data-promotion]').forEach((button) => {
      button.addEventListener('click', () => actions.promote(button.dataset.promotion));
    });
    $('#settings-form').addEventListener('submit', (event) => {
      event.preventDefault();
      actions.applySettings({
        mode: $('#game-mode').value, humanColor: $('#human-color').value, level: Number($('#level').value),
        minutes: Number($('#minutes').value), increment: Number($('#increment').value),
        coordinates: $('#coordinates').checked, legalHints: $('#legal-hints').checked
      });
    });
    $('#confirm-action').addEventListener('click', () => {
      const action = this.confirmAction;
      this.confirmAction = null;
      $('#confirm-dialog').close();
      action?.();
    });
    $('#agree-draw').addEventListener('click', () => { $('#draw-dialog').close(); actions.agreeDraw(); });
    $('#claim-draw').addEventListener('click', () => { $('#draw-dialog').close(); actions.claimDraw(); });
    $('#claim-form').addEventListener('submit', (event) => {
      event.preventDefault();
      if (actions.claimMove($('#claim-move').value)) $('#draw-dialog').close();
      else $('#claim-error').textContent = 'Esse lance não permite reivindicar empate.';
    });
    $('#coordinate-form').addEventListener('submit', (event) => {
      event.preventDefault();
      if (actions.coordinateMove($('#move-input').value)) $('#move-input').value = '';
    });
    for (const id of ['settings-dialog', 'confirm-dialog', 'draw-dialog']) {
      document.getElementById(id).addEventListener('close', () => actions.resume());
    }
    $('#promotion-dialog').addEventListener('close', () => actions.promotionClosed());
  }

  message(text) {
    if ($('#game-message').textContent !== text) $('#game-message').textContent = text;
  }

  update(controller, selected, focus) {
    const turn = controller.chess.turn();
    const outcome = controller.outcome;
    $('#turn-title').textContent = outcome ? resultNames[outcome.type] : turn === 'w' ? 'Vez das brancas' : 'Vez das negras';
    for (const color of ['w', 'b']) {
      $('#player-' + color).classList.toggle('active', !outcome && turn === color);
    }
    $('#undo').disabled = controller.history().length === 0;
    $('#draw').disabled = Boolean(outcome);
    $('#resign').disabled = Boolean(outcome);
    $('#export-pgn').disabled = controller.history().length === 0;
    if (outcome) {
      const winner = outcome.winner === 'w' ? 'brancas' : 'negras';
      this.message(outcome.winner ? 'Vitória das ' + winner + '.' : 'Partida encerrada em empate.');
    } else if (selected) {
      this.message('Casa ' + selected + ' selecionada. Escolha o destino.');
    } else if (focus) {
      this.message('Casa ' + focus + '. Use Enter para selecionar.');
    } else if (controller.chess.isCheck()) {
      this.message('Xeque. Proteja o rei.');
    } else {
      this.message('Selecione uma peça para jogar.');
    }
    this.updateClock(controller);
    if (this.lastHistory !== controller.history()) {
      this.lastHistory = controller.history();
      this.renderHistory(this.lastHistory);
    }
  }

  updateClock(controller) {
    for (const color of ['w', 'b']) {
      const clock = $('#clock-' + color);
      const text = controller.options.minutes ? formatClock(controller.remaining[color]) : 'Sem limite';
      if (clock.textContent !== text) clock.textContent = text;
      clock.classList.toggle('low', controller.options.minutes > 0 && controller.remaining[color] < 30000);
    }
  }

  renderHistory(history) {
    const list = $('#move-list');
    list.replaceChildren();
    $('#empty-history').hidden = history.length > 0;
    $('#move-table').hidden = history.length === 0;
    let row;
    history.forEach((move, index) => {
      const number = Number(move.before.split(' ')[5]);
      if (move.color === 'w' || !row) {
        row = document.createElement('tr');
        const numberCell = document.createElement('td');
        numberCell.textContent = number + '.';
        row.append(numberCell, document.createElement('td'), document.createElement('td'));
        list.append(row);
      }
      const cell = row.children[move.color === 'w' ? 1 : 2];
      cell.textContent = notation(move.san);
      cell.title = move.from + '–' + move.to;
      if (index === history.length - 1) cell.classList.add('latest');
    });
    const scroll = $('#history-scroll');
    scroll.scrollTop = scroll.scrollHeight;
  }

  toggleComputerOptions() { $('#computer-options').hidden = $('#game-mode').value !== 'computer'; }

  settings(options) {
    $('#game-mode').value = options.mode;
    $('#human-color').value = options.humanColor;
    $('#level').value = String(options.level);
    this.toggleComputerOptions();
    $('#minutes').value = String(options.minutes);
    $('#increment').value = String(options.increment);
    $('#coordinates').checked = options.coordinates;
    $('#legal-hints').checked = options.legalHints;
    $('#settings-dialog').showModal();
  }

  confirm(title, text, label, action) {
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    $('#confirm-action').textContent = label;
    this.confirmAction = action;
    $('#confirm-dialog').showModal();
  }

  promotion() { $('#promotion-dialog').showModal(); }
  closePromotion() { if ($('#promotion-dialog').open) $('#promotion-dialog').close(); }
  closeSettings() { $('#settings-dialog').close(); }

  draw(canClaim) {
    $('#claim-draw').hidden = !canClaim;
    $('#claim-error').textContent = '';
    $('#claim-move').value = '';
    $('#draw-description').textContent = canClaim
      ? 'Você pode reivindicar o empate ou confirmar um acordo entre os jogadores.'
      : 'Para aceitar o acordo, o outro jogador deve confirmar. Também é possível anunciar um lance válido para reivindicar empate.';
    $('#draw-dialog').showModal();
  }
}
