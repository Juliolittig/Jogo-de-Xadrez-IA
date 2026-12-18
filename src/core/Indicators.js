import * as THREE from 'three';
import { squarePosition } from './BoardCoordinates.js';

export function createIndicators() {
  const group = new THREE.Group();
  const plane = new THREE.PlaneGeometry(0.94, 0.94);
  const dot = new THREE.CircleGeometry(0.13, 32);
  const ring = new THREE.RingGeometry(0.34, 0.43, 40);
  const outline = new THREE.RingGeometry(0.44, 0.48, 4, 1, Math.PI / 4);
  const make = (color, opacity) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide
  });
  const materials = {
    last: make(0xd9b866, 0.32),
    selected: make(0x64e1cc, 0.42),
    legal: make(0x68dbc3, 0.8),
    capture: make(0xf0a36c, 0.85),
    check: make(0xf05a58, 0.55),
    focus: make(0xffffff, 0.8),
    hint: make(0xa7a2ff, 0.55)
  };

  function clear() { group.clear(); }

  function mark(square, geometry, material, order) {
    if (!square) return;
    const { x, z } = squarePosition(square);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.09 + order * 0.002, z);
    mesh.renderOrder = order;
    group.add(mesh);
  }

  function update({ selected, legal = [], last, check, focus, hint, showLegal = true }) {
    clear();
    if (last) {
      mark(last.from, plane, materials.last, 1);
      mark(last.to, plane, materials.last, 1);
    }
    if (hint) {
      mark(hint.from, plane, materials.hint, 2);
      mark(hint.to, plane, materials.hint, 2);
    }
    mark(check, plane, materials.check, 3);
    mark(selected, plane, materials.selected, 2);
    if (showLegal) {
      const seen = new Set();
      for (const move of legal) {
        if (seen.has(move.to)) continue;
        seen.add(move.to);
        mark(move.to, move.captured ? ring : dot, move.captured ? materials.capture : materials.legal, 4);
      }
    }
    mark(focus, outline, materials.focus, 5);
  }

  return {
    group, update,
    dispose() {
      [plane, dot, ring, outline].forEach((geometry) => geometry.dispose());
      Object.values(materials).forEach((material) => material.dispose());
    }
  };
}
