export const GAME_KEY = 'xadrez3d.partida.v1';
export const SETTINGS_KEY = 'xadrez3d.config.v1';

export function readStorage(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

export function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* O navegador pode bloquear o armazenamento. */ }
}
