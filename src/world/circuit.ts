import * as THREE from 'three';
import { createBridge } from './bridge';
import { Terrain } from './terrain';
import { createAsphalt, markFlatRoad } from './asphalt';
import { groundSurface, wallSurface } from './surfaces';
import { arrowTexture, checkerTexture, kerbTexture } from './textures';
import { Track, type Range, type TrackLayout } from './track';
import { createTunnel } from './tunnel';
import { createVegetation } from './vegetation';

/** Circuito costero. La recta de meta va a 5 m sobre el mar, que queda a la derecha. */
const layout: TrackLayout = {
  points: [
    [0, 5, -120], // 0 meta
    [0, 5, 60],
    [-12, 5, 210],
    [8, 5, 330],
    [40, 7, 430], // 4 empieza el puente
    [66, 10, 550],
    [95, 8, 670], // 6 acaba el puente
    [175, 7, 755],
    [290, 9, 760],
    [380, 14, 680],
    [410, 19, 570], // 10 entra al túnel
    [390, 21, 450],
    [400, 19, 330], // 12 sale del túnel
    [450, 14, 220],
    [490, 9, 100],
    [440, 6, -10],
    [330, 5, -50],
    [260, 5, -140],
    [280, 5, -260],
    [230, 5, -370],
    [110, 5, -400],
    [15, 5, -310],
  ],
  bridge: [4, 6],
  tunnel: [10, 12],
};

export function createCircuit() {
  const track = new Track(layout);
  const terrain = new Terrain(track);
  const group = new THREE.Group();
  const vegetation = createVegetation(track, terrain);
  group.add(
    terrain.group,
    createRoad(track),
    createBridge(track),
    createTunnel(track),
    vegetation.group,
    createCornerSigns(track),
  );
  return { track, group, palmTops: vegetation.palmTops };
}

function createRoad(track: Track) {
  const group = new THREE.Group();
  const w = track.halfWidth;
  // Oclusión precalculada en los vértices: dentro del túnel, junto al muro y en su base
  const inTunnel = (i: number) => 1 - 0.3 * track.insideTunnel(i);
  const nearWall = (i: number, offset: number) => {
    const gap = Math.abs(Math.abs(offset) - track.walls[i] - 0.2);
    return inTunnel(i) * (0.45 + 0.55 * THREE.MathUtils.smoothstep(gap, 0.2, 1.6));
  };
  const n = track.points.length;

  const surface = markFlatRoad(track.strip({ profile: () => [[-w, 0.03], [w, 0.03]], material: createAsphalt(), tile: 24, brightness: inTunnel }));
  surface.name = 'calzada';
  group.add(surface);

  const kerb = new THREE.MeshStandardMaterial({ map: kerbTexture(), roughness: 0.7 });
  group.add(
    track.strip({ profile: () => [[-w - 1, 0.02], [-w - 0.6, 0.09], [-w, 0.035]], material: kerb, tile: 4 }),
    track.strip({ profile: () => [[w, 0.035], [w + 0.6, 0.09], [w + 1, 0.02]], material: kerb, tile: 4 }),
  );

  // Arcén de arena que se hunde bajo el terreno; en puente y túnel es de hormigón
  const ground = groundSurface();
  const sand = new THREE.MeshStandardMaterial({ ...ground, color: '#c9ab74', roughness: 1, vertexColors: true });
  const concrete = new THREE.MeshStandardMaterial({ ...ground, color: '#9a938c', roughness: 0.9, vertexColors: true });
  const { bridge, tunnel } = track;
  const open: Range[] = [[0, bridge[0]], [bridge[1], tunnel[0]], [tunnel[1], n]];
  for (const range of open) {
    for (const side of [-1, 1]) {
      const profile = (i: number) =>
        ordered(side, [[w + 0.9, 0.02], [track.walls[i] - 1.3, 0.02], [track.walls[i], 0.02], [track.walls[i] + 0.5, 0], [track.walls[i] + 2, -0.1], [track.walls[i] + 8, -2.4]]);
      group.add(track.strip({ profile, material: sand, tile: 7, tileAcross: 7, range, brightness: nearWall }));
    }
  }
  for (const range of [bridge, tunnel]) {
    for (const side of [-1, 1]) {
      const profile = (i: number) => ordered(side, [[w + 0.9, 0.02], [track.walls[i], 0.02], [track.walls[i] + 0.7, 0.02]]);
      group.add(track.strip({ profile, material: concrete, tile: 7, tileAcross: 7, range, brightness: nearWall }));
    }
  }

  // Barrera baja con el canto redondeado
  sand.normalScale.setScalar(0.45);
  const barrier = new THREE.MeshStandardMaterial({ ...wallSurface(), color: '#ddd5ca', roughness: 0.8, vertexColors: true, side: THREE.DoubleSide });
  const shape: [number, number][] = [[0, 0], [0.1, 0.5], [0.16, 0.78], [0.3, 0.85], [0.44, 0.78], [0.6, -0.1]];
  for (const side of [-1, 1]) {
    const profile = (i: number) => ordered(side, shape.map(([x, y]) => [track.walls[i] + x, y]));
    group.add(track.strip({ profile, material: barrier, tile: 10, castShadow: true, brightness: (i, _offset, y) => inTunnel(i) * (0.5 + 0.5 * THREE.MathUtils.smoothstep(y, 0, 0.6)) }));
  }

  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 2, 2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: checkerTexture(), roughness: 0.9 }),
  );
  line.position.copy(track.points[0]);
  line.position.y += 0.045;
  line.rotation.y = track.headingAt(0);
  line.receiveShadow = true;
  group.add(line);
  return group;
}

/** Coloca un perfil a un lado de la pista, siempre de izquierda a derecha. */
function ordered(side: number, profile: [number, number][]) {
  const placed = profile.map(([offset, y]) => [offset * side, y] as [number, number]);
  return side < 0 ? placed.reverse() : placed;
}

/** Flechas en el exterior de las curvas cerradas. */
function createCornerSigns(track: Track) {
  const n = track.points.length;
  const matrices: THREE.Matrix4[][] = [[], []]; // izquierda, derecha
  for (let i = 0; i < n; i += 6) {
    const turn = track.at(track.tangents, i - 8).clone().cross(track.at(track.tangents, i + 8)).y;
    const nearNarrow = track.walls[i] < 12;
    if (Math.abs(turn) < 0.42 || nearNarrow) continue;
    const toLeft = turn > 0;
    const side = toLeft ? 1 : -1;
    const position = track.pointBeside(i, side * (track.walls[i] + 1.1));
    position.y += 1.5;
    // Mira hacia los coches que llegan
    const rotation = new THREE.Euler(0, track.headingAt(i) + Math.PI + side * 0.5, 0);
    matrices[toLeft ? 0 : 1].push(
      new THREE.Matrix4().compose(position, new THREE.Quaternion().setFromEuler(rotation), new THREE.Vector3(1, 1, 1)),
    );
  }

  const group = new THREE.Group();
  matrices.forEach((list, right) => {
    const material = new THREE.MeshStandardMaterial({ map: arrowTexture(right === 1), roughness: 0.6, side: THREE.DoubleSide });
    const signs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.8, 1.4), material, list.length);
    list.forEach((matrix, i) => signs.setMatrixAt(i, matrix));
    signs.castShadow = true;
    group.add(signs);
  });
  return group;
}
