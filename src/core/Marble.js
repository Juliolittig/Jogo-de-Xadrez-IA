import * as THREE from 'three';

// Ruído periódico para criar veios suaves sem baixar imagens externas.
function createNoise() {
  const size = 128;
  const values = new Float32Array(size * size);
  let seed = 4127;
  for (let i = 0; i < values.length; i++) {
    seed = (seed * 16807) % 2147483647;
    values[i] = (seed - 1) / 2147483646;
  }
  const at = (x, y) => values[((y % size + size) % size) * size + ((x % size + size) % size)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const top = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx;
    const bottom = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
}

export function createMarbleTextures() {
  const size = 512;
  const noise = createNoise();
  const light = document.createElement('canvas');
  const dark = document.createElement('canvas');
  light.width = dark.width = size;
  light.height = dark.height = size;
  const lightContext = light.getContext('2d');
  const darkContext = dark.getContext('2d');
  const lightPixels = lightContext.createImageData(size, size);
  const darkPixels = darkContext.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const cloud = noise(u * 5, v * 5) * 0.6 + noise(u * 13, v * 13) * 0.4;
      const warp = noise(u * 4 + 12, v * 4 + 7) * 2.7
        + noise(u * 11, v * 11) * 0.65 + noise(u * 29, v * 29) * 0.16;
      const wave = Math.abs(Math.sin((u * 2.1 + v * 1.4 + warp) * Math.PI * 2));
      const vein = Math.pow(1 - wave, 15);
      const grain = noise(u * 120, v * 120) - 0.5;
      const i = (y * size + x) * 4;
      const l = 199 + cloud * 32 - vein * 53 + grain * 7;
      const d = 31 + cloud * 21 + vein * 36 + grain * 5;
      lightPixels.data.set([l * 0.96, l, l * 0.98, 255], i);
      darkPixels.data.set([d * 0.72, d * 1.04, d * 1.12, 255], i);
    }
  }
  lightContext.putImageData(lightPixels, 0, 0);
  darkContext.putImageData(darkPixels, 0, 0);

  return [light, dark].map((canvas) => {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  });
}
