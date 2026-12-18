import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createCamera(canvas) {
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 11;
  controls.maxDistance = 42;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI / 2.35;
  controls.target.set(0, -0.12, 0);
  const direction = new THREE.Vector3(0.62, 1.35, 1.55).normalize();
  let fitDistance = 17;

  function reset() {
    camera.position.copy(controls.target).addScaledVector(direction, fitDistance);
    controls.update();
  }

  function resize(width, height) {
    const oldFit = fitDistance;
    camera.aspect = width / height;
    camera.setViewOffset(width, height, 0, height * 0.075, width, height);
    fitDistance = Math.min(40, 17 * Math.max(1, 0.95 / camera.aspect));
    camera.position.sub(controls.target).multiplyScalar(fitDistance / oldFit).add(controls.target);
    controls.update();
  }

  function flip() {
    const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }

  function zoom(factor) {
    const offset = camera.position.clone().sub(controls.target);
    offset.setLength(THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance));
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }

  reset();
  return { camera, controls, reset, resize, zoom, flip, dispose: () => controls.dispose() };
}
