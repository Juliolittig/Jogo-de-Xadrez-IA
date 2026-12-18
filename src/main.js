import './styles/main.css';
import './styles/menu.css';
import './styles/experience.css';
import { AudioStudio } from './audio/AudioStudio.js';
import { ExperienceSettings } from './interface/ExperienceSettings.js';
import { TrainingStudio } from './training/TrainingStudio.js';
import { Chess } from 'chess.js';
import { createScene } from './core/Scene.js';
import { startGame } from './Game.js';
import { MainMenu } from './menu/MainMenu.js';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#scene');
const menuPage = $('#main-menu');
const gamePage = $('#game-app');
const preview = $('.menu-preview');
const stage = $('.stage');
preview.prepend(canvas);
const gameCanvasLabel = canvas.getAttribute('aria-label');
function setCanvasMode(isGame) {
  canvas.tabIndex = isGame ? 0 : -1;
  canvas.setAttribute('aria-label', isGame ? gameCanvasLabel : 'Prévia tridimensional do tabuleiro. Arraste para girar.');
}
setCanvasMode(false);

let scene = null;
let game = null;
let screen = 'menu';
const audio = new AudioStudio();

try {
  scene = createScene(canvas);
  scene.setPosition(new Chess().board());
} catch (error) {
  console.error('Prévia 3D indisponível:', error);
  $('#preview-fallback').hidden = false;
  canvas.hidden = true;
}

function showGame(options = null) {
  if (screen === 'game') return;
  screen = 'game';
  gamePage.hidden = false;
  menuPage.hidden = true;
  stage.prepend(canvas);
  setCanvasMode(true);
  if (!game) game = startGame(scene, audio);
  else if (!options) game.activate();
  if (options) game.startNew(options);
  $('#back-menu').focus();
}

function showMenu() {
  if (screen === 'game') {
    game?.suspend();
    screen = 'menu';
    gamePage.hidden = true;
    menuPage.hidden = false;
    preview.prepend(canvas);
    setCanvasMode(false);
    if (scene) {
      scene.setPosition(new Chess().board());
      scene.setIndicators({});
      scene.reset();
    }
  }
  menu.refresh();
}

function navigate(target, options = null) {
  const hash = target === 'game' ? '#partida' : '#inicio';
  if (location.hash !== hash) history.pushState(null, '', hash);
  if (target === 'game') showGame(options);
  else showMenu();
}

new ExperienceSettings(audio, scene, {
  beforeOpen: () => { if (screen === 'game') game?.pauseForAudio(); },
  afterClose: () => { if (screen === 'game') game?.resumeAfterAudio(); }
});
new TrainingStudio(audio);

const menu = new MainMenu({
  continue: () => navigate('game'),
  start: (options) => navigate('game', options)
});

$('#back-menu').addEventListener('click', () => navigate('menu'));
function syncLocation() {
  if (location.hash === '#partida') showGame();
  else showMenu();
}
window.addEventListener('popstate', syncLocation);
window.addEventListener('hashchange', syncLocation);
window.addEventListener('storage', () => { if (screen === 'menu') menu.refresh(); });
menu.refresh();
syncLocation();
document.documentElement.dataset.appReady = 'true';

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    audio.dispose();
    game?.dispose();
    scene?.dispose();
    window.removeEventListener('popstate', syncLocation);
    window.removeEventListener('hashchange', syncLocation);
  });
}
