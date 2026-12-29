import * as THREE from 'three';
import { layeredNoise, noise } from './noise';
import { createSea } from './sea';
import { groundSurface } from './surfaces';
import type { Track } from './track';

const { smoothstep, lerp } = THREE.MathUtils;

const AREA = { x0: -260, x1: 920, z0: -860, z1: 960 };
const CELL = 10; // m
const FLAT = 24; // m a cada lado de la pista que se allanan
const BLEND = 50; // m a los que el terreno ya es el natural

/** Relieve sin la pista: mar al oeste y al norte, una ensenada y montañas en el interior. */
export function naturalHeight(x: number, z: number) {
  const inlet = 300 * Math.exp(-(((z - 555) / 95) ** 4));
  const shore = -38 + 9 * Math.sin(z / 70) + inlet;
  const inland = Math.min(x - shore, 845 - z + 12 * Math.sin(x / 60)); // m desde la orilla
  if (inland < 0) return Math.max(inland * 0.12, -12);

  const beach = Math.min(inland, 45) * 0.07;
  const rough = layeredNoise(x / 95, z / 95);
  const hills = rough * 24 * smoothstep(inland, 45, 220);
  const ridges = (90 * smoothstep(x, 560, 860) + 75 * smoothstep(-z, 480, 800)) * (0.45 + rough);
  const toMountain = ((x - 425) ** 2 + (z - 450) ** 2) / 115 ** 2;
  const mountain = 62 * Math.exp(-toMountain) * (0.75 + 0.5 * rough);
  return beach + hills + ridges + mountain;
}

export class Terrain {
  readonly group = new THREE.Group();
  private ground: { x: number; y: number; z: number }[];

  constructor(track: Track) {
    // El puente no cuenta: debajo queda el mar
    this.ground = track.points.filter((_, i) => i <= track.bridge[0] || i >= track.bridge[1]);
    this.group.add(this.createGround(), createSea());
  }

  /** Altura del suelo, allanado cerca de la pista. */
  heightAt(x: number, z: number) {
    let best = Infinity;
    let roadY = 0;
    for (const p of this.ground) {
      const distance = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (distance < best) {
        best = distance;
        roadY = p.y;
      }
    }
    return lerp(roadY - 0.6, naturalHeight(x, z), smoothstep(Math.sqrt(best), FLAT, BLEND));
  }

  private createGround() {
    const width = AREA.x1 - AREA.x0;
    const depth = AREA.z1 - AREA.z0;
    const geometry = new THREE.PlaneGeometry(width, depth, width / CELL, depth / CELL);
    geometry.rotateX(-Math.PI / 2).translate((AREA.x0 + AREA.x1) / 2, 0, (AREA.z0 + AREA.z1) / 2);

    const position = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      position.setY(i, this.heightAt(x, z));
      uv.setXY(i, x / 14, z / 14);
    }
    geometry.computeVertexNormals();

    // Arena junto al mar, hierba seca encima y roca en las pendientes
    const sand = new THREE.Color('#d9b98a');
    const wetSand = new THREE.Color('#94765a');
    const grass = new THREE.Color('#7f8450');
    const dryGrass = new THREE.Color('#ac9a5c');
    const rock = new THREE.Color('#8b7565');
    const color = new THREE.Color();
    const colors: number[] = [];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      color.copy(grass).lerp(dryGrass, noise(x / 38, z / 38));
      color.lerp(sand, 1 - smoothstep(y, 3, 6.5));
      color.lerp(wetSand, 1 - smoothstep(y, 0, 0.8));
      color.lerp(rock, 1 - smoothstep(geometry.attributes.normal.getY(i), 0.74, 0.9));
      color.multiplyScalar(openness(position, i, width / CELL + 1));
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const material = new THREE.MeshStandardMaterial({ ...groundSurface(), vertexColors: true, roughness: 1 });
    // La misma textura a dos tamaños: así no se ve la repetición desde lejos
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        'diffuseColor.rgb *= (texture2D(map, vMapUv).rgb + texture2D(map, vMapUv * 0.137).rgb) * 0.62;',
      );
    };
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** Oclusión precalculada: un punto más bajo que los de alrededor recibe menos luz. */
function openness(position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, columns: number) {
  const reach = [2, -2, 2 * columns, -2 * columns];
  const around = reach.map((step) => (i + step >= 0 && i + step < position.count ? position.getY(i + step) : position.getY(i)));
  const depth = around.reduce((sum, y) => sum + y, 0) / 4 - position.getY(i);
  return 1 - 0.5 * smoothstep(depth, 0.3, 5);
}
