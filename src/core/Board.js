import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createMarbleTextures } from './Marble.js';

function coordinateTexture(label) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = '#d9c699';
  context.font = '500 74px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, 64, 67);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createBoard() {
  const group = new THREE.Group();
  const textures = createMarbleTextures();
  const materials = [];
  const geometries = [];
  const ownMaterial = (material) => { materials.push(material); return material; };
  const ownGeometry = (geometry) => { geometries.push(geometry); return geometry; };
  const slate = ownMaterial(new THREE.MeshStandardMaterial({
    color: 0x17343b, metalness: 0.35, roughness: 0.27
  }));
  const edge = ownMaterial(new THREE.MeshStandardMaterial({
    color: 0xb39b67, metalness: 0.75, roughness: 0.3
  }));
  const tileMaterials = textures.map((map) => ownMaterial(new THREE.MeshStandardMaterial({
    map, metalness: 0.08, roughness: 0.24
  })));

  function add(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  const rounded = (w, h, d, radius) => ownGeometry(new RoundedBoxGeometry(w, h, d, 3, radius));
  add(rounded(9.3, 0.40, 9.3, 0.14), slate, 0, -0.40, 0);
  add(rounded(9.16, 0.07, 9.16, 0.035), edge, 0, -0.61, 0);
  add(rounded(9.05, 0.18, 9.05, 0.07), slate, 0, -0.71, 0);
  add(rounded(9.24, 0.25, 9.24, 0.10), slate, 0, -0.15, 0);

  const longRail = rounded(9.2, 0.15, 0.58, 0.055);
  const shortRail = rounded(0.58, 0.15, 8.05, 0.055);
  for (const sign of [-1, 1]) {
    add(longRail, slate, 0, -0.01, sign * 4.3);
    add(shortRail, slate, sign * 4.3, -0.01, 0);
  }
  const stripX = ownGeometry(new THREE.BoxGeometry(8.08, 0.012, 0.018));
  const stripZ = ownGeometry(new THREE.BoxGeometry(0.018, 0.012, 8.08));
  for (const sign of [-1, 1]) {
    add(stripX, edge, 0, 0.073, sign * 4.045);
    add(stripZ, edge, sign * 4.045, 0.073, 0);
  }

  const tile = rounded(0.993, 0.16, 0.993, 0.018);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const mesh = add(tile, tileMaterials[(row + col) % 2], col - 3.5, 0, row - 3.5);
      mesh.rotation.y = ((row * 7 + col * 3) % 4) * Math.PI / 2;
      mesh.userData.square = 'abcdefgh'[col] + (8 - row);
    }
  }

  const labelGeometry = ownGeometry(new THREE.PlaneGeometry(0.29, 0.29));
  const labelTextures = [];
  const labels = [];
  for (let i = 0; i < 8; i++) {
    for (const [label, x, z] of [
      ['ABCDEFGH'[i], i - 3.5, 4.32],
      [String(8 - i), -4.32, i - 3.5]
    ]) {
      const map = coordinateTexture(label);
      labelTextures.push(map);
      const material = ownMaterial(new THREE.MeshBasicMaterial({
        map, transparent: true, depthWrite: false
      }));
      const labelMesh = new THREE.Mesh(labelGeometry, material);
      labelMesh.rotation.x = -Math.PI / 2;
      labelMesh.position.set(x, 0.071, z);
      group.add(labelMesh);
      labels.push(labelMesh);
    }
  }

  return {
    group,
    textures,
    setCoordinates(visible) { labels.forEach((label) => { label.visible = visible; }); },
    dispose() {
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      [...textures, ...labelTextures].forEach((texture) => texture.dispose());
    }
  };
}
