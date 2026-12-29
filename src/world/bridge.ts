import * as THREE from 'three';
import type { Track } from './track';

const TOWER_HEIGHT = 34; // m sobre la calzada
const LEG = 11.6; // m del centro a cada pata

/** Puente atirantado: tablero, pilares en el mar, dos torres y sus cables. */
export function createBridge(track: Track) {
  const group = new THREE.Group();
  const [from, to] = track.bridge;
  const concrete = new THREE.MeshStandardMaterial({ color: '#c9beb2', roughness: 0.75, side: THREE.DoubleSide });

  group.add(
    track.strip({
      profile: () => [[-10.6, 0], [-10.8, -0.9], [-6.5, -2.1], [6.5, -2.1], [10.8, -0.9], [10.6, 0]],
      material: concrete,
      tile: 10,
      range: [from - 1, to + 1],
      castShadow: true,
    }),
  );

  // Pilares cada 36 m
  for (let i = from + 6; i < to - 3; i += 12) {
    const p = track.points[i];
    const height = p.y + 10;
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.8, height, 20), concrete);
    pier.scale.z = 0.55;
    pier.rotation.y = track.headingAt(i);
    pier.position.set(p.x, p.y - 1.9 - height / 2, p.z);
    group.add(pier);
  }

  const cables: [THREE.Vector3, THREE.Vector3][] = [];
  const length = to - from;
  for (const at of [0.27, 0.73]) {
    const center = Math.round(from + length * at);
    const reach = Math.round(length * 0.22);
    group.add(createTower(track, center, concrete));
    for (const side of [-1, 1]) {
      for (let step = 5; step <= reach; step += 4) {
        for (const direction of [-1, 1]) {
          const top = track.pointBeside(center, side * (LEG - 1.6));
          top.y += TOWER_HEIGHT - 2 - (reach - step) * 0.5;
          const end = track.pointBeside(center + direction * step, side * 10.5);
          end.y += 0.7;
          cables.push([top, end]);
        }
      }
    }
  }
  group.add(createCables(cables));
  return group;
}

/** Torre en H con las patas inclinadas hacia dentro. */
function createTower(track: Track, index: number, material: THREE.Material) {
  const tower = new THREE.Group();
  const deck = track.points[index];
  tower.position.copy(deck);
  tower.rotation.y = track.headingAt(index);
  const below = deck.y + 10;
  for (const side of [-1, 1]) {
    const height = TOWER_HEIGHT + below;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.35, height, 18), material);
    leg.position.set(side * LEG, height / 2 - below, 0);
    // Se inclina desde la calzada para no invadirla
    leg.rotation.z = side * 0.035;
    leg.castShadow = true;
    tower.add(leg);
  }
  for (const y of [11, 25]) {
    const beam = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, LEG * 2 - 1.5, 6, 14).rotateZ(Math.PI / 2), material);
    beam.position.y = y;
    beam.castShadow = true;
    tower.add(beam);
  }
  return tower;
}

function createCables(cables: [THREE.Vector3, THREE.Vector3][]) {
  const mesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.07, 0.07, 1, 5),
    new THREE.MeshStandardMaterial({ color: '#efe6da', roughness: 0.5 }),
    cables.length,
  );
  const up = new THREE.Vector3(0, 1, 0);
  cables.forEach(([a, b], i) => {
    const direction = b.clone().sub(a);
    const length = direction.length();
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, direction.normalize());
    mesh.setMatrixAt(
      i,
      new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), rotation, new THREE.Vector3(1, length, 1)),
    );
  });
  return mesh;
}
