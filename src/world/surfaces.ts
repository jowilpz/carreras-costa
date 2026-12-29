import * as THREE from 'three';
import { seededRandom, tileNoise } from './noise';

/** Color y relieve de una superficie. Los dos salen del mismo mapa de alturas, así que encajan. */
export interface Surface {
  map: THREE.Texture;
  normalMap: THREE.Texture;
}

type Heights = Float32Array;

function setup(texture: THREE.Texture) {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Convierte alturas en un normal map que se repite sin cortes. */
export function normalMapFrom(heights: Heights, width: number, height: number, strength: number) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const up = ((y + 1) % height) * width;
    const down = ((y + height - 1) % height) * width;
    for (let x = 0; x < width; x++) {
      const dx = (heights[y * width + ((x + width - 1) % width)] - heights[y * width + ((x + 1) % width)]) * strength;
      const dy = (heights[down + x] - heights[up + x]) * strength;
      const scale = 127 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * width + x) * 4;
      data[i] = 128 + dx * scale;
      data[i + 1] = 128 + dy * scale;
      data[i + 2] = 128 + scale;
      data[i + 3] = 255;
    }
  }
  return setup(new THREE.DataTexture(data, width, height));
}

/** Pinta cada píxel según su altura y su posición. `paint` devuelve rojo, verde y azul de 0 a 255. */
function colorMapFrom(width: number, height: number, paint: (x: number, y: number, i: number) => [number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const [r, g, b] = paint(x, y, i);
      data.set([r, g, b, 255], i * 4);
    }
  }
  const texture = setup(new THREE.DataTexture(new Uint8Array(data.buffer), width, height));
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Líneas quebradas al azar, para las grietas. Devuelve 0 donde no hay y hasta 1 en el fondo. */
function cracks(width: number, height: number, count: number, random: () => number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.strokeStyle = '#fff';
  const walk = (x: number, y: number, angle: number, steps: number, line: number) => {
    for (let i = 0; i < steps; i++) {
      const nx = x + Math.cos(angle) * 6;
      const ny = y + Math.sin(angle) * 6;
      ctx.lineWidth = line * (1 - (i / steps) * 0.7);
      ctx.beginPath();
      // Se dibuja también al otro lado, para que la textura se repita sin cortes
      for (const shift of [-height, 0, height]) {
        ctx.moveTo(x, y + shift);
        ctx.lineTo(nx, ny + shift);
      }
      ctx.stroke();
      if (steps > 14 && random() < 0.09) walk(nx, ny, angle + (random() < 0.5 ? -1 : 1), 5 + random() * 9, line * 0.7);
      [x, y] = [nx, ny];
      angle += (random() - 0.5) * 1.5;
    }
  };
  for (let i = 0; i < count; i++) walk((0.08 + random() * 0.84) * width, random() * height, random() * 7, 16 + random() * 34, 1.5);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  return Float32Array.from({ length: width * height }, (_, i) => pixels[i * 4 + 3] / 255);
}

/** Asfalto de todo el ancho (16 m) y 24 m de largo, con líneas, rodadas, parches y grietas. */
export function asphaltSurface(): Surface {
  const w = 512;
  const h = 1024;
  const random = seededRandom(3);
  const crack = cracks(w, h, 9, random);
  const grain = Float32Array.from({ length: w * h }, random);
  const heights = grain.map((g, i) => g * 0.5 - crack[i] * 1.1);

  const map = colorMapFrom(w, h, (x, y, i) => {
    const u = x / w;
    const v = y / h;
    const stain = tileNoise(u * 6, v * 9, 6, 9) * 0.6 + tileNoise(u * 24, v * 36, 24, 36) * 0.4;
    // Rodadas más oscuras por donde pasan los coches
    const lane = Math.min(...[0.17, 0.33, 0.67, 0.83].map((c) => Math.abs(u - c)));
    let tone = 62 + stain * 24 + (grain[i] - 0.5) * 34 - 15 * Math.max(1 - lane / 0.07, 0);
    tone *= 1 - crack[i] * 0.72;
    const edge = (u > 0.02 && u < 0.032) || (u > 0.968 && u < 0.98);
    const dash = Math.abs(u - 0.5) < 0.005 && v % 0.5 < 0.2;
    if (edge || dash) {
      const wear = THREE.MathUtils.smoothstep(stain + grain[i] * 0.25, 0.62, 0.8) * 0.75; // pintura gastada
      tone = THREE.MathUtils.lerp(222, tone, Math.max(wear, crack[i]));
    }
    return [tone, tone * 0.985, tone * 0.97];
  });
  return { map, normalMap: normalMapFrom(heights, w, h, 0.6) };
}

/** Arena y tierra: grano neutro con ondas suaves. El color lo pone cada material. */
export function groundSurface(): Surface {
  const size = 256;
  const random = seededRandom(5);
  const heights = new Float32Array(size * size);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      const [u, v] = [x / size, y / size];
      const dunes = tileNoise(u * 5, v * 14, 5, 14) * 1.6 + tileNoise(u * 22, v * 22, 22, 22) * 0.8;
      heights[i] = dunes + tileNoise(u * 64, v * 64, 64, 64) * 0.5 + random() * 0.25;
    }
  }
  const map = colorMapFrom(size, size, (_x, _y, i) => {
    const tone = 168 + heights[i] * 26;
    return [tone, tone * 0.985, tone * 0.95];
  });
  return { map, normalMap: normalMapFrom(heights, size, size, 2.2) };
}

/** Roca: capas horizontales con fracturas. */
export function rockSurface(): Surface {
  const size = 512;
  const random = seededRandom(11);
  const crack = cracks(size, size, 16, random);
  const heights = new Float32Array(size * size);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      const [u, v] = [x / size, y / size];
      const bend = tileNoise(u * 4, v * 4, 4, 4);
      const layers = Math.abs(((v * 7 + bend * 0.9) % 1) - 0.5) * 2; // estratos
      const lumps = Math.abs(tileNoise(u * 9, v * 9, 9, 9) - 0.5) * 2;
      const fine = tileNoise(u * 40, v * 40, 40, 40);
      heights[i] = layers * 2.6 + lumps * 3 + fine * 1.4 + random() * 0.2 - crack[i] * 3;
    }
  }
  const map = colorMapFrom(size, size, (_x, _y, i) => {
    const tone = 118 + heights[i] * 17;
    return [tone, tone * 0.97, tone * 0.93];
  });
  return { map, normalMap: normalMapFrom(heights, size, size, 1.7) };
}

/** Muro de hormigón: una junta cada 5 m, manchas de lluvia y poros. Cubre 10 m de largo. */
export function wallSurface(): Surface {
  const w = 128; // de abajo arriba del muro
  const h = 1024; // a lo largo
  const random = seededRandom(13);
  const heights = new Float32Array(w * h);
  const stains = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    const joint = Math.min(y % (h / 2), h / 2 - (y % (h / 2)));
    for (let x = 0; x < w; x++, i++) {
      const [u, v] = [x / w, y / h];
      const pore = random() > 0.992 ? -1.5 : 0;
      heights[i] = tileNoise(u * 6, v * 48, 6, 48) * 0.9 + random() * 0.18 + pore - (joint < 4 ? 3 : 0);
      stains[i] = tileNoise(u * 1.5, v * 60, 2, 60) * 0.6 + tileNoise(u * 5, v * 20, 5, 20) * 0.4 + (joint < 5 ? 0.5 : 0);
    }
  }
  const map = colorMapFrom(w, h, (_x, _y, i) => {
    const tone = 250 - stains[i] * 82 + heights[i] * 7;
    return [tone, tone * 0.985, tone * 0.955];
  });
  return { map, normalMap: normalMapFrom(heights, w, h, 1.3) };
}

/** Olas pequeñas para el mar y las ondas de los charcos. */
export function waterNormalMap() {
  const size = 256;
  const heights = new Float32Array(size * size);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      const [u, v] = [x / size, y / size];
      // Crestas afiladas: el valor absoluto del ruido, del revés
      const ridge = (n: number) => 1 - Math.abs(tileNoise(u * n, v * n, n, n) * 2 - 1);
      heights[i] = ridge(6) * 6 + ridge(13) * 2.6 + ridge(29) * 1;
    }
  }
  return normalMapFrom(heights, size, size, 0.8);
}
