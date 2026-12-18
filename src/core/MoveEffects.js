import * as THREE from 'three';
import { squarePosition } from './BoardCoordinates.js';

export function createMoveEffects() {
  const group = new THREE.Group();
  const ringGeometry = new THREE.RingGeometry(0.36, 0.425, 48);
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0xffdc87, transparent: true, depthWrite: false, side: THREE.DoubleSide
  });
  const ring = new THREE.Mesh(ringGeometry, ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 10;
  group.add(ring);
  const moteGeometry = new THREE.SphereGeometry(0.036, 6, 4);
  const moteMaterial = new THREE.MeshBasicMaterial({ color: 0xffdc93, transparent: true, depthWrite: false });
  const motes = Array.from({ length: 8 }, () => {
    const mesh = new THREE.Mesh(moteGeometry, moteMaterial);
    group.add(mesh);
    return mesh;
  });
  let current = null;
  group.visible = false;

  function start(move, reduced = false) {
    const { x, z } = squarePosition(move.to);
    current = { x, z, capture: Boolean(move.captured), reduced, start: performance.now() };
    group.visible = true;
    update(current.start);
  }

  function update(time) {
    if (!current) return false;
    const t = Math.max(0, (time - current.start) / 850);
    if (t >= 1) { clear(); return false; }
    ring.position.set(current.x, 0.105, current.z);
    ring.scale.setScalar(current.reduced ? 1 : 0.88 + t * 0.32);
    ringMaterial.opacity = current.reduced ? 0.9 : Math.min(1, (1 - t) * 2.5);
    moteMaterial.opacity = (1 - t) * 0.9;
    motes.forEach((mesh, i) => {
      mesh.visible = current.capture && !current.reduced;
      const angle = i * Math.PI / 4;
      const radius = 0.18 + t * 0.55;
      mesh.position.set(current.x + Math.cos(angle) * radius, 0.14 + Math.sin(t * Math.PI) * 0.3, current.z + Math.sin(angle) * radius);
    });
    return true;
  }

  function clear() { current = null; group.visible = false; }
  return {
    group, start, update, clear,
    dispose() { ringGeometry.dispose(); ringMaterial.dispose(); moteGeometry.dispose(); moteMaterial.dispose(); }
  };
}
