import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createLighting(scene, renderer) {
  const generator = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = generator.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.55;
  room.dispose();
  generator.dispose();

  const ambient = new THREE.HemisphereLight(0xd5f6ff, 0x315158, 1.2);
  const key = new THREE.DirectionalLight(0xffefd8, 2.5);
  key.position.set(3, 10, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 35 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.025;
  const rim = new THREE.DirectionalLight(0x68d6e3, 1.6);
  rim.position.set(-6, 4, -5);
  scene.add(ambient, key, rim);

  const floorGeometry = new THREE.PlaneGeometry(200, 200);
  const floorMaterial = new THREE.ShadowMaterial({ opacity: 0.36 });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.81;
  floor.receiveShadow = true;
  scene.add(floor);

  return {
    dispose() {
      environment.dispose();
      key.shadow.map?.dispose();
      floorGeometry.dispose();
      floorMaterial.dispose();
    }
  };
}
