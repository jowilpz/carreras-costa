import * as THREE from 'three';
import { noise } from './noise';
import { naturalHeight } from './terrain';
import { groundSurface, rockSurface } from './surfaces';
import type { Track } from './track';

const HALF = 10.7; // m del centro a la pared
const WALL = 3; // m de pared recta antes de la bóveda
const ROOF = 5; // m de bóveda sobre la pared
const LAMP_EVERY = 6; // muestras entre lámparas

/** Altura del techo del túnel a cierta distancia del centro. */
const archHeight = (offset: number) => WALL + ROOF * Math.sqrt(Math.max(1 - (offset / HALF) ** 2, 0));

export function createTunnel(track: Track) {
  const group = new THREE.Group();
  const [from, to] = track.tunnel;

  // Perfil de la bóveda, de izquierda a derecha
  const arch: [number, number][] = [[-HALF, -0.2], [-HALF, 1.5]];
  for (let i = 0; i <= 16; i++) {
    const angle = Math.PI * (1 - i / 16);
    arch.push([Math.cos(angle) * HALF, WALL + Math.sin(angle) * ROOF]);
  }
  arch.push([HALF, 1.5], [HALF, -0.2]);

  // La luz de las lámparas va precalculada en los vértices: no cuesta nada al dibujar
  const wall = new THREE.MeshBasicMaterial({
    map: groundSurface().map,
    color: '#ffe0b4',
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const brightness = (index: number, _offset: number, height: number) => {
    const toLamp = Math.abs(((index - from + LAMP_EVERY / 2) % LAMP_EVERY) - LAMP_EVERY / 2);
    const lamp = Math.exp(-((toLamp / 1.9) ** 2)) * (0.25 + 0.75 * (height / (WALL + ROOF)));
    const daylight = Math.exp(-Math.min(index - from, to - index) / 4);
    return 0.05 + 0.4 * lamp + 0.32 * daylight;
  };
  group.add(
    track.strip({ profile: () => arch, material: wall, tile: 30, range: [from, to], brightness, castShadow: true }),
    createLamps(track),
  );

  const rock = new THREE.MeshStandardMaterial({ ...rockSurface(), color: '#c09a7c', roughness: 1, side: THREE.DoubleSide });
  group.add(createHill(track, rock));
  const concrete = new THREE.MeshStandardMaterial({ color: '#b9aea3', roughness: 0.85, side: THREE.DoubleSide });
  for (const [index, outward] of [[from, -1], [to, 1]]) {
    group.add(createCliff(track, index, outward, rock), createPortal(track, index, outward, arch, concrete));
  }
  return group;
}

function createLamps(track: Track) {
  const [from, to] = track.tunnel;
  const count = Math.floor((to - from) / LAMP_EVERY) + 1;
  const lamps = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.14, 3, 4, 8).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8f').multiplyScalar(2.5) }),
    count,
  );
  const up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < count; k++) {
    const i = from + k * LAMP_EVERY;
    const position = track.points[i].clone();
    position.y += WALL + ROOF - 0.25;
    const rotation = new THREE.Quaternion().setFromAxisAngle(up, track.headingAt(i));
    lamps.setMatrixAt(k, new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(1, 1, 1)));
  }
  return lamps;
}

// Posiciones laterales de la ladera. Los bordes de la boca aparecen dos veces
// para que la pared del acantilado baje recta hasta el suelo.
const LADDER = [-62, -54, -47, -40, -33, -26, -20, -15, -HALF, -HALF, -8, -5, -2.5, 0, 2.5, 5, 8, HALF, HALF, 15, 20, 26, 33, 40, 47, 54, 62];
const RIGHT_EDGE = LADDER.lastIndexOf(HALF);
const LEFT_EDGE = LADDER.indexOf(-HALF);

/** Altura de la montaña sobre la calzada, siempre por encima de la bóveda. */
function hillHeight(track: Track, index: number, offset: number) {
  const p = track.pointBeside(index, offset);
  const natural = naturalHeight(p.x, p.z) - p.y;
  const far = Math.abs(offset);
  const cover = (WALL + ROOF + 3.5) * (1 - THREE.MathUtils.smoothstep(far, 18, 46)) - 2;
  const sink = Math.max(far - 46, 0) * 0.25; // el borde se mete bajo el terreno
  return Math.max(natural, cover) - sink;
}

/** Montaña por encima del túnel. */
function createHill(track: Track, material: THREE.Material) {
  return track.strip({
    profile: (i) => LADDER.map((offset) => [offset, hillHeight(track, i, offset)]),
    material,
    tile: 14,
    tileAcross: 14,
    range: track.tunnel,
  });
}

/** Pared de roca irregular alrededor de la boca. `outward` indica hacia dónde mira. */
function createCliff(track: Track, index: number, outward: number, material: THREE.Material) {
  const rows = 7;
  const forward = track.tangents[index];
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  LADDER.forEach((offset, j) => {
    const overMouth = j > LEFT_EDGE && j < RIGHT_EDGE;
    const bottom = overMouth ? archHeight(offset) : -3;
    const top = hillHeight(track, index, offset);
    for (let k = 0; k <= rows; k++) {
      const t = k / rows;
      const y = THREE.MathUtils.lerp(bottom, top, t);
      // Sobresale abajo, lejos de la boca, y encaja con la ladera arriba
      const away = THREE.MathUtils.smoothstep(Math.abs(offset), HALF + 1, 24);
      const bulge = outward * away * (1 - t) * (3 + 9 * noise(offset / 9 + 50, y / 6 + 50));
      const p = track.pointBeside(index, offset).addScaledVector(forward, bulge);
      positions.push(p.x, p.y + y, p.z);
      uvs.push(offset / 14, y / 14);
      if (j < LADDER.length - 1 && k < rows) {
        const a = j * (rows + 1) + k;
        const b = a + rows + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/** Marco de hormigón de la boca. */
function createPortal(track: Track, index: number, outward: number, arch: [number, number][], material: THREE.Material) {
  // Sección del marco: [cuánto se separa de la bóveda, cuánto sale]
  const section = [[0, -0.5], [0, 2.4], [0.25, 2.7], [1.3, 2.7], [1.55, 2.4], [1.55, -0.5]];
  const forward = track.tangents[index];
  const positions: number[] = [];
  const indices: number[] = [];
  arch.forEach(([offset, y], i) => {
    // Hacia fuera de la bóveda: horizontal en las paredes y radial en el techo
    const out = y < WALL ? new THREE.Vector2(Math.sign(offset), 0) : new THREE.Vector2(offset / HALF, (y - WALL) / ROOF).normalize();
    section.forEach(([away, depth], k) => {
      const p = track.pointBeside(index, offset + out.x * away).addScaledVector(forward, outward * depth);
      positions.push(p.x, p.y + y + out.y * away, p.z);
      if (i < arch.length - 1 && k < section.length - 1) {
        const a = i * section.length + k;
        const b = a + section.length;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
