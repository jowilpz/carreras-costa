import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise, seededRandom } from './noise';
import type { Terrain } from './terrain';
import { rockSurface } from './surfaces';
import { frondTexture } from './textures';
import type { Track } from './track';

const PER_GROUP = 24; // plantas por grupo: los que no se ven no se dibujan

export function createVegetation(track: Track, terrain: Terrain) {
  const random = seededRandom(7);
  const between = (a: number, b: number) => a + (b - a) * random();
  const palms: THREE.Matrix4[] = [];
  const rocks: THREE.Matrix4[] = [];

  /** Planta algo al lado de la pista, si no cae al mar. */
  const place = (list: THREE.Matrix4[], index: number, offset: number, size: number, tilt: number) => {
    const p = track.pointBeside(index, offset);
    p.y = terrain.heightAt(p.x, p.z) - 0.25;
    if (p.y < 0.2) return;
    const rotation = new THREE.Euler(between(-tilt, tilt), between(0, 7), between(-tilt, tilt));
    list.push(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(rotation), new THREE.Vector3(size, size, size)));
  };

  const distanceTo = (i: number, [a, b]: [number, number]) => Math.max(a - i, i - b, 0);
  for (let i = 0; i < track.points.length; i += 5) {
    if (distanceTo(i, track.bridge) < 6) continue;
    const nearTunnel = distanceTo(i, track.tunnel) < 14;
    const p = track.points[i];
    const coast = p.y < 8; // en la parte alta hay menos palmeras y más roca
    for (const side of [-1, 1]) {
      const wall = track.walls[i];
      if (!nearTunnel && random() < (coast ? 0.85 : 0.35)) {
        place(palms, i, side * (wall + between(2.6, 5)), between(0.85, 1.2), 0.07);
      }
      if (!nearTunnel && random() < 0.4) place(palms, i, side * (wall + between(9, 26)), between(0.75, 1.3), 0.1);
      if (random() < (coast ? 0.25 : 0.6)) place(rocks, i, side * (wall + between(5, 26)), between(0.5, 2.2), 0.6);
    }
  }

  const group = new THREE.Group();
  const trunk = new THREE.MeshStandardMaterial({ color: '#8a6f55', roughness: 0.95, vertexColors: true });
  const leaves = new THREE.MeshStandardMaterial({
    map: frondTexture(),
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.75,
    vertexColors: true,
  });
  const rock = new THREE.MeshStandardMaterial({ ...rockSurface(), color: '#b09880', roughness: 1, vertexColors: true });
  scatter(group, trunkGeometry(), trunk, palms);
  scatter(group, crownGeometry(), leaves, palms);
  scatter(group, rockGeometry(), rock, rocks);
  const palmTops = palms.map((matrix) => new THREE.Vector3(lean(TRUNK_HEIGHT), TRUNK_HEIGHT, 0).applyMatrix4(matrix));
  return { group, palmTops };
}

/** Dibuja muchas copias de una pieza, repartidas en grupos seguidos a lo largo de la pista. */
function scatter(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]) {
  for (let start = 0; start < matrices.length; start += PER_GROUP) {
    const part = matrices.slice(start, start + PER_GROUP);
    const mesh = new THREE.InstancedMesh(geometry, material, part.length);
    part.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

/** Oclusión precalculada: oscurece cada vértice según su posición. */
function shade(geometry: THREE.BufferGeometry, light: (x: number, y: number, z: number) => number) {
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    colors.fill(light(position.getX(i), position.getY(i), position.getZ(i)), i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

const TRUNK_HEIGHT = 7.5;
/** Curva del tronco: cuánto se desplaza a cada altura. */
const lean = (y: number) => 1.1 * (y / TRUNK_HEIGHT) ** 2;

function trunkGeometry() {
  const geometry = new THREE.CylinderGeometry(0.13, 0.24, TRUNK_HEIGHT, 7, 6, true).translate(0, TRUNK_HEIGHT / 2, 0);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) position.setX(i, position.getX(i) + lean(position.getY(i)));
  geometry.computeVertexNormals();
  // Oscuro al pie y bajo la copa
  return shade(geometry, (_x, y) => Math.min(0.45 + y * 0.55, 1) * Math.min(0.5 + (TRUNK_HEIGHT - y) * 0.35, 1));
}

/** Copa: hojas en dos alturas que se arquean hacia abajo. */
function crownGeometry() {
  const fronds: THREE.BufferGeometry[] = [];
  const count = 11;
  for (let k = 0; k < count; k++) {
    const length = k % 2 ? 3.6 : 4.2;
    const rise = k % 2 ? 1.5 : 0.7;
    const frond = new THREE.PlaneGeometry(1.7, 1, 2, 5).translate(0, 0.5, 0);
    const position = frond.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const t = position.getY(i);
      const droop = rise * t - 2.9 * t * t - Math.abs(x) * 0.35; // nervio alto y bordes caídos
      position.setXYZ(i, x, droop, t * length * (1 - 0.12 * t));
    }
    fronds.push(frond.rotateY((k / count) * Math.PI * 2 + (k % 2) * 0.2));
  }
  const crown = mergeGeometries(fronds).translate(lean(TRUNK_HEIGHT), TRUNK_HEIGHT - 0.05, 0);
  crown.computeVertexNormals();
  // Las hojas se tapan entre sí cerca del tronco
  return shade(crown, (x, _y, z) => 0.5 + 0.6 * Math.min(Math.hypot(x - lean(TRUNK_HEIGHT), z) / 2.6, 1));
}

function rockGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const position = geometry.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    p.multiplyScalar(0.7 + 0.6 * noise(p.x * 1.7 + 9, p.y * 1.7 + p.z * 1.3 + 9));
    position.setXYZ(i, p.x * 1.2, p.y * 0.75, p.z);
  }
  geometry.computeVertexNormals();
  return shade(geometry, (_x, y) => 0.4 + 0.6 * THREE.MathUtils.smoothstep(y, -0.5, 0.25));
}
