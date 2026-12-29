import * as THREE from 'three';
import { tileNoise } from './noise';

/** Altura de la calzada (m) en la parte llana junto al mar: solo ahí se forman charcos. */
export const FLAT_ROAD = 5;
const FLAT_MARGIN = 0.12;

const SIZE = 256;
const COVERS = 170; // m que cubre el mapa antes de repetirse
/** A partir de qué valor del mapa el asfalto está mojado y a partir de cuál hay charco. */
export const DAMP = 0.5;
export const PUDDLE = 0.61;
export const PUDDLE_FULL = 0.65;
export const PUDDLE_SCALE = 1 / COVERS;

const values = new Float32Array(SIZE * SIZE);
for (let y = 0, i = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++, i++) {
    const [u, v] = [x / SIZE, y / SIZE];
    values[i] = tileNoise(u * 15, v * 15, 15, 15) * 0.68 + tileNoise(u * 34, v * 34, 34, 34) * 0.22 + tileNoise(u * 80, v * 80, 80, 80) * 0.1;
  }
}

/** El mismo mapa como textura, para el shader del asfalto. */
export function puddleTexture() {
  const texture = new THREE.DataTexture(Uint8Array.from(values, (v) => v * 255), SIZE, SIZE, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** 1 donde la calzada es llana, 0 en las cuestas. */
export const flatness = (roadY: number) => 1 - THREE.MathUtils.smoothstep(Math.abs(roadY - FLAT_ROAD), FLAT_MARGIN * 0.4, FLAT_MARGIN);

/** Si hay un charco en ese punto de la calzada. */
export function isPuddle(x: number, roadY: number, z: number) {
  if (flatness(roadY) < 0.5) return false;
  const cell = (n: number) => ((Math.floor(n * PUDDLE_SCALE * SIZE) % SIZE) + SIZE) % SIZE;
  return values[cell(z) * SIZE + cell(x)] > PUDDLE;
}
