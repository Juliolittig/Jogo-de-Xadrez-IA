import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = [
  [0, 0], [0.29, 0], [0.34, 0.025], [0.35, 0.065], [0.34, 0.105],
  [0.30, 0.13], [0.29, 0.16], [0.31, 0.18], [0.30, 0.21],
  [0.24, 0.24]
];

const STEMS = {
  p: [[0.19, 0.28], [0.13, 0.40], [0.12, 0.48], [0.18, 0.51], [0.18, 0.54], [0, 0.55]],
  r: [[0.22, 0.29], [0.19, 0.39], [0.18, 0.61], [0.24, 0.66], [0.25, 0.70],
    [0.23, 0.74], [0.24, 0.79], [0.25, 0.82], [0.15, 0.82], [0.14, 0.75], [0, 0.75]],
  n: [[0.22, 0.28], [0.23, 0.31], [0.24, 0.34], [0, 0.34]],
  b: [[0.18, 0.29], [0.13, 0.44], [0.12, 0.61], [0.20, 0.65], [0.22, 0.69],
    [0.21, 0.72], [0.13, 0.75], [0.13, 0.78], [0, 0.79]],
  q: [[0.19, 0.29], [0.14, 0.43], [0.12, 0.65], [0.15, 0.79], [0.23, 0.83],
    [0.25, 0.87], [0.23, 0.91], [0.16, 0.93], [0.19, 0.99], [0.25, 1.10],
    [0.25, 1.14], [0.17, 1.14], [0.14, 1.05], [0, 1.05]],
  k: [[0.20, 0.29], [0.15, 0.44], [0.13, 0.70], [0.15, 0.84], [0.24, 0.88],
    [0.26, 0.92], [0.24, 0.96], [0.17, 0.98], [0.17, 1.02], [0.21, 1.08],
    [0.19, 1.13], [0.11, 1.16], [0, 1.16]]
};

function lathe(points) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 32);
}

function horseOutline() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.20, 0.33);
  shape.quadraticCurveTo(-0.15, 0.46, -0.23, 0.62);
  shape.lineTo(-0.35, 0.65);
  shape.quadraticCurveTo(-0.40, 0.68, -0.37, 0.74);
  shape.lineTo(-0.23, 0.91);
  shape.lineTo(-0.20, 1.04);
  shape.lineTo(-0.12, 0.96);
  shape.lineTo(-0.05, 1.06);
  shape.lineTo(0.01, 0.96);
  shape.quadraticCurveTo(0.26, 0.87, 0.25, 0.62);
  shape.quadraticCurveTo(0.24, 0.46, 0.20, 0.33);
  shape.closePath();
  return shape;
}

// Cada modelo é unido por material para reduzir as chamadas de desenho.
function createTemplate(type) {
  const parts = { body: [], trim: [], detail: [] };

  function add(geometry, role = 'body', position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
    const transform = new THREE.Object3D();
    transform.position.set(...position);
    transform.rotation.set(...rotation);
    transform.scale.set(...scale);
    transform.updateMatrix();
    const normalized = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    normalized.applyMatrix4(transform.matrix);
    for (const attribute of Object.keys(normalized.attributes)) {
      if (!['position', 'normal', 'uv'].includes(attribute)) normalized.deleteAttribute(attribute);
    }
    parts[role].push(normalized);
    geometry.dispose();
  }

  function ring(radius, y, tube = 0.012) {
    add(new THREE.TorusGeometry(radius, tube, 8, 32), 'trim', [0, y, 0], [Math.PI / 2, 0, 0]);
  }

  function ball(radius, position, role = 'body', scale = [1, 1, 1]) {
    add(new THREE.SphereGeometry(radius, 16, 12), role, position, [0, 0, 0], scale);
  }

  function curve(points, radius, role) {
    const path = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    add(new THREE.TubeGeometry(path, 16, radius, 6, false), role);
  }

  add(lathe([...BASE, ...STEMS[type]]));
  ring(0.305, 0.17, 0.009);
  ring(0.244, 0.245, 0.008);

  if (type === 'p') {
    ball(0.145, [0, 0.665, 0]);
    ring(0.17, 0.525, 0.009);
  }

  if (type === 'r') {
    const block = new RoundedBoxGeometry(0.115, 0.15, 0.13, 2, 0.018);
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      add(block.clone(), 'body', [Math.sin(angle) * 0.19, 0.87, Math.cos(angle) * 0.19], [0, angle, 0]);
    }
    block.dispose();
    ring(0.236, 0.70);
  }

  if (type === 'n') {
    const horse = new THREE.ExtrudeGeometry(horseOutline(), {
      depth: 0.20, bevelEnabled: true, bevelThickness: 0.035,
      bevelSize: 0.025, bevelSegments: 3, curveSegments: 12
    });
    add(horse, 'body', [0, 0, -0.10]);
    ring(0.23, 0.32);
    for (const side of [-1, 1]) {
      ball(0.10, [-0.08, 0.75, side * 0.105], 'body', [1, 1.1, 0.38]);
      ball(0.026, [-0.18, 0.85, side * 0.14], 'detail', [1, 1, 0.5]);
      ball(0.017, [-0.33, 0.72, side * 0.13], 'detail', [1, 1, 0.5]);
      curve([[0.01, 0.94, side * 0.13], [0.16, 0.82, side * 0.14],
        [0.20, 0.64, side * 0.14], [0.15, 0.47, side * 0.13]], 0.013, 'trim');
    }
  }

  if (type === 'b') {
    add(lathe([[0, 0.77], [0.11, 0.78], [0.16, 0.84], [0.17, 0.90],
      [0.14, 0.97], [0.08, 1.04], [0.035, 1.08], [0, 1.09]]));
    ring(0.20, 0.69);
    ball(0.043, [0, 1.10, 0], 'trim');
    for (const side of [-1, 1]) {
      curve([[-0.11, 0.88, side * 0.125], [-0.035, 0.94, side * 0.151],
        [0.035, 1.00, side * 0.10]], 0.011, 'detail');
    }
  }

  if (type === 'q') {
    ring(0.24, 0.87);
    ring(0.245, 1.12, 0.009);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const x = Math.sin(angle);
      const z = Math.cos(angle);
      curve([[x * 0.19, 1.11, z * 0.19], [x * 0.22, 1.18, z * 0.22],
        [x * 0.24, 1.22, z * 0.24]], 0.027, 'body');
      ball(0.041, [x * 0.24, 1.23, z * 0.24], 'trim');
    }
    ball(0.075, [0, 1.17, 0]);
  }

  if (type === 'k') {
    ring(0.245, 0.92);
    ball(0.09, [0, 1.17, 0]);
    add(new RoundedBoxGeometry(0.075, 0.31, 0.075, 2, 0.015), 'body', [0, 1.36, 0]);
    add(new RoundedBoxGeometry(0.23, 0.073, 0.075, 2, 0.014), 'body', [0, 1.40, 0]);
  }

  const result = {};
  for (const [role, list] of Object.entries(parts)) {
    if (!list.length) continue;
    result[role] = mergeGeometries(list);
    list.forEach((geometry) => geometry.dispose());
  }
  return result;
}

export function createPieces(textures, initial = true) {
  const group = new THREE.Group();
  const templates = Object.fromEntries(['p', 'r', 'n', 'b', 'q', 'k'].map((type) => [type, createTemplate(type)]));
  const materials = {
    w: {
      body: new THREE.MeshStandardMaterial({ map: textures[0], color: 0xf2e3c6, roughness: 0.22, metalness: 0.12 }),
      trim: new THREE.MeshStandardMaterial({ color: 0xb39b67, roughness: 0.3, metalness: 0.65 }),
      detail: new THREE.MeshStandardMaterial({ color: 0x33434a, roughness: 0.35 })
    },
    b: {
      body: new THREE.MeshStandardMaterial({ map: textures[1], color: 0xdce2e8, roughness: 0.19, metalness: 0.25 }),
      trim: new THREE.MeshStandardMaterial({ color: 0xb39b67, roughness: 0.3, metalness: 0.7 }),
      detail: new THREE.MeshStandardMaterial({ color: 0xc8b788, roughness: 0.3, metalness: 0.5 })
    }
  };

  function createPiece(type, color) {
    const piece = new THREE.Group();
    for (const [role, geometry] of Object.entries(templates[type])) {
      const mesh = new THREE.Mesh(geometry, materials[color][role]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      piece.add(mesh);
    }
    piece.userData = { type, color };
    return piece;
  }

  function place(type, color, file, rank) {
    const piece = createPiece(type, color);
    if (type === 'n' && file === 1) piece.rotation.y = Math.PI;
    piece.position.set(file - 3.5, 0.081, 4.5 - rank);
    piece.userData.square = 'abcdefgh'[file] + rank;
    group.add(piece);
  }

  const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let file = 0; initial && file < 8; file++) {
    place(backRank[file], 'w', file, 1);
    place('p', 'w', file, 2);
    place('p', 'b', file, 7);
    place(backRank[file], 'b', file, 8);
  }

  return {
    group,
    createPiece,
    dispose() {
      Object.values(templates).forEach((template) => Object.values(template).forEach((geometry) => geometry.dispose()));
      Object.values(materials).forEach((set) => Object.values(set).forEach((material) => material.dispose()));
    }
  };
}
