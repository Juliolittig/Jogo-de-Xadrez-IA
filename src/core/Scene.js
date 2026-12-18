import * as THREE from 'three';
import { createBoard } from './Board.js';
import { createCamera } from './Camera.js';
import { createLighting } from './Lighting.js';
import { createPieces } from './Pieces.js';
import { createPieceView } from './PieceView.js';
import { createMoveEffects } from './MoveEffects.js';
import { createIndicators } from './Indicators.js';
import { positionSquare } from './BoardCoordinates.js';

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  const view = createCamera(canvas);
  const board = createBoard();
  const pieces = createPieces(board.textures, false);
  const pieceView = createPieceView(pieces);
  const indicators = createIndicators();
  const effects = createMoveEffects();
  let effectsEnabled = true;
  let effectsActive = false;
  const lighting = createLighting(scene, renderer);
  scene.add(board.group, pieces.group, indicators.group, effects.group);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.08);
  let frame = 0;
  let animating = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function requestRender() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function render(time) {
    frame = 0;
    if (animating) {
      animating = pieceView.update(time);
      if (animating) requestRender();
      else renderer.shadowMap.needsUpdate = true;
    }
    if (effectsActive) {
      effectsActive = effects.update(time);
      if (effectsActive) requestRender();
    }
    view.controls.update();
    renderer.render(scene, view.camera);
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    view.resize(width, height);
    requestRender();
  }

  function setRay(x, y) {
    view.camera.updateMatrixWorld();
    const rect = canvas.getBoundingClientRect();
    pointer.set((x - rect.left) / rect.width * 2 - 1, -(y - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, view.camera);
  }

  function project(x, y) {
    setRay(x, y);
    return raycaster.ray.intersectPlane(plane, new THREE.Vector3());
  }

  function finishAnimation() {
    if (pieceView.finish()) {
      animating = false;
      renderer.shadowMap.needsUpdate = true;
      requestRender();
    }
  }

  function pick(x, y) {
    finishAnimation();
    setRay(x, y);
    pieces.group.updateMatrixWorld(true);
    const hit = raycaster.intersectObjects(pieces.group.children, true)[0];
    if (hit) return pieceView.squareOf(hit.object);
    const point = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    return point ? positionSquare(point.x, point.z) : null;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  view.controls.addEventListener('change', requestRender);
  resize();

  return {
    pick, project, positionSquare,
    setPosition(position, move = null) {
      finishAnimation();
      effects.clear();
      effectsActive = false;
      if (move) {
        const animate = !reducedMotion.matches;
        pieceView.apply(move, animate);
        animating = animate;
        if (effectsEnabled) {
          effects.start(move, reducedMotion.matches);
          effectsActive = true;
        }
      } else {
        pieceView.build(position);
      }
      renderer.shadowMap.needsUpdate = true;
      requestRender();
    },
    previewEffect() {
      effects.start({ to: 'e4', captured: 'p' }, reducedMotion.matches);
      effectsActive = true;
      requestRender();
    },
    setEffectsEnabled(enabled) {
      effectsEnabled = enabled;
      if (!enabled) { effects.clear(); effectsActive = false; requestRender(); }
    },
    setIndicators(state) { indicators.update(state); requestRender(); },
    preview(square, point) { if (point) pieceView.preview(square, point); requestRender(); },
    restore(square) { pieceView.restore(square); requestRender(); },
    setCoordinates(visible) {
      board.setCoordinates(visible);
      requestRender();
    },
    reset() { view.reset(); requestRender(); },
    flip() { view.flip(); requestRender(); },
    zoom(factor) { view.zoom(factor); requestRender(); },
    dispose() {
      cancelAnimationFrame(frame);
      view.controls.removeEventListener('change', requestRender);
      observer.disconnect();
      view.dispose();
      indicators.dispose();
      effects.dispose();
      pieces.dispose();
      board.dispose();
      lighting.dispose();
      renderer.dispose();
    }
  };
}
