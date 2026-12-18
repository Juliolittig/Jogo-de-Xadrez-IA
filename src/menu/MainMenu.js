import { ChessController } from '../chess/ChessController.js';
import { GAME_KEY, SETTINGS_KEY, readStorage } from '../storage.js';

const $ = (selector) => document.querySelector(selector);

export function savedMatchSummary() {
  const saved = readStorage(GAME_KEY);
  if (!saved) return null;
  try {
    const controller = new ChessController();
    controller.restore(saved);
    const settings = readStorage(SETTINGS_KEY);
    const mode = settings?.mode === 'computer' ? 'Contra a IA' : 'Mesa local';
    const count = controller.history().length;
    return {
      finished: Boolean(controller.outcome),
      description: mode + ' · ' + count + (count === 1 ? ' lance' : ' lances')
    };
  } catch { return null; }
}

export class MainMenu {
  constructor(actions) {
    this.actions = actions;
    this.mode = 'local';
    $('#continue-match').addEventListener('click', () => actions.continue());
    document.querySelectorAll('[data-new-mode]').forEach((button) => {
      button.addEventListener('click', () => this.setup(button.dataset.newMode));
    });
    $('#setup-mode').addEventListener('change', () => this.updateMode());
    $('#setup-time').addEventListener('change', () => this.updateMode());
    $('#setup-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const options = {
        mode: $('#setup-mode').value,
        humanColor: $('#setup-color').value,
        level: Number($('#setup-level').value),
        minutes: Number($('#setup-time').value),
        increment: Number($('#setup-increment').value)
      };
      $('#setup-dialog').close();
      actions.start(options);
    });
    document.querySelectorAll('[data-menu-close]').forEach((button) => {
      button.addEventListener('click', () => document.getElementById(button.dataset.menuClose).close());
    });
    $('#quick-guide').addEventListener('click', () => $('#guide-dialog').showModal());
  }

  refresh() {
    const summary = savedMatchSummary();
    $('#continue-match').hidden = !summary;
    $('#continue-label').textContent = summary?.finished ? 'Rever partida salva' : 'Continuar partida';
    $('#continue-detail').textContent = summary?.description ?? '';
    $('#menu-save-note').hidden = !summary;
  }

  setup(mode) {
    const settings = readStorage(SETTINGS_KEY) ?? {};
    $('#setup-mode').value = mode;
    $('#setup-color').value = settings.humanColor === 'b' ? 'b' : 'w';
    $('#setup-level').value = String(Number.isInteger(settings.level) ? settings.level : 1);
    $('#setup-time').value = '0';
    $('#setup-increment').value = '0';
    $('#setup-warning').hidden = !savedMatchSummary();
    this.updateMode();
    $('#setup-dialog').showModal();
  }

  updateMode() {
    $('#setup-computer').hidden = $('#setup-mode').value !== 'computer';
    $('#setup-increment').disabled = $('#setup-time').value === '0';
  }

  error(message) { $('#menu-error').textContent = message; }
}
