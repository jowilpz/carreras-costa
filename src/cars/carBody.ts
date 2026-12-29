import * as THREE from 'three';

type Point = [x: number, y: number, z: number];

/**
 * Red de puntos de media carrocería (x >= 0, morro hacia +Z).
 * Cada fila es una línea del coche (bajos, cintura, techo...) y cada columna una
 * estación, desde el centro del morro (0) hasta el centro de la zaga (última).
 */
export type BodyNet = Point[][];

/** Zona rectangular de la red con su propio material: cristales, faros, parrilla... */
export interface BodyRegion {
  u: [number, number];
  v: [number, number];
  material: THREE.Material;
}

export interface WheelArch {
  z: number;
  y: number;
  radius: number;
}

/** Curva suave por los puntos que nunca se pasa de largo (Hermite monótona). */
function smooth(values: number[], t: number) {
  const last = values.length - 1;
  const i = Math.min(Math.floor(t), last - 1);
  const f = t - i;
  const slope = (k: number) => {
    if (k <= 0 || k >= last) return 0;
    const before = values[k] - values[k - 1];
    const after = values[k + 1] - values[k];
    return before * after > 0 ? (2 * before * after) / (before + after) : 0;
  };
  // En los extremos la pendiente es la del propio tramo
  const m0 = i === 0 ? values[1] - values[0] : slope(i);
  const m1 = i + 1 === last ? values[last] - values[last - 1] : slope(i + 1);
  const f2 = f * f;
  const f3 = f2 * f;
  return (2 * f3 - 3 * f2 + 1) * values[i] + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * values[i + 1] + (f3 - f2) * m1;
}

/** Superficie curva del coche: (u, v) → punto. u va de morro a zaga; v, de abajo arriba. */
export class CarBody {
  readonly uMax: number;
  readonly vMax: number;

  /** `simple` usa menos triángulos, para los rivales. */
  constructor(readonly net: BodyNet, private simple = false) {
    this.uMax = net[0].length - 1;
    this.vMax = net.length - 1;
  }

  point(u: number, v: number) {
    const coordinate = (axis: number) =>
      smooth(this.net.map((line) => smooth(line.map((p) => p[axis]), u)), v);
    return new THREE.Vector3(coordinate(0), coordinate(1), coordinate(2));
  }

  normal(u: number, v: number) {
    const e = 0.02;
    const clampU = (value: number) => Math.min(Math.max(value, 0), this.uMax);
    const clampV = (value: number) => Math.min(Math.max(value, 0), this.vMax);
    // En las puntas la red se cierra en un punto: se mira un poco más adentro
    const safeU = Math.min(Math.max(u, 0.04), this.uMax - 0.04);
    const alongU = this.point(clampU(safeU + e), v).sub(this.point(clampU(safeU - e), v));
    const alongV = this.point(safeU, clampV(v + e)).sub(this.point(safeU, clampV(v - e)));
    const normal = alongU.cross(alongV);
    if (u === 0 || u === this.uMax || v === this.vMax) normal.x = 0; // eje de simetría
    return normal.normalize();
  }

  /** Busca (u, v) para un punto del costado dado por su z y su altura. */
  findOnSide(z: number, y: number, uRange: [number, number] = [1.5, this.uMax - 1.5]) {
    let u = 0;
    let v = 1;
    for (let pass = 0; pass < 6; pass++) {
      u = bisect((t) => z - this.point(t, v).z, uRange[0], uRange[1]);
      v = bisect((t) => this.point(u, t).y - y, 0, 3);
    }
    return { u, v };
  }

  /** Malla de los dos lados, agrupada por material y con los pasos de rueda recortados. */
  build(paint: THREE.Material, regions: BodyRegion[], cladding: BodyRegion, arches: WheelArch[]) {
    const all = [...regions, cladding];
    const steps = this.simple ? 2 : 7; // divisiones entre cada par de puntos
    const us = divisions(this.uMax, steps, all.flatMap((r) => r.u));
    const vs = divisions(this.vMax, steps, all.flatMap((r) => r.v));

    // Dos columnas pegadas en cada borde del arco para que el corte sea limpio
    const edge = 1e-4;
    const insideArch = (u: number) => arches.find((a) => Math.abs(this.point(u, 1).z - a.z) < a.radius);
    for (const arch of arches) {
      for (const side of [1, -1]) {
        const u = this.findOnSide(arch.z + side * arch.radius, arch.y).u;
        us.push(u - edge, u + edge);
      }
      // Más columnas dentro para que el arco salga redondo
      const cuts = this.simple ? 9 : 20;
      for (let i = 1; i < cuts; i++) {
        us.push(this.findOnSide(arch.z + Math.cos((i / cuts) * Math.PI) * arch.radius, arch.y).u);
      }
    }
    us.sort((a, b) => a - b);

    const positions: number[] = [];
    const normals: number[] = [];
    const rows = vs.length;
    for (const u of us) {
      const arch = insideArch(u);
      const dz = arch ? this.point(u, 1).z - arch.z : 0;
      const archY = arch ? arch.y + Math.sqrt(Math.max(arch.radius ** 2 - dz ** 2, 0)) : 0;
      const start = arch ? bisect((t) => this.point(u, t).y - archY, 0, 2.95) : 0;
      for (const v of vs) {
        const actual = v < 3 ? start + (v / 3) * (3 - start) : v;
        positions.push(...this.point(u, actual).toArray());
        normals.push(...this.normal(u, actual).toArray());
      }
    }

    const byMaterial = new Map<THREE.Material, number[]>();
    for (let i = 0; i < us.length - 1; i++) {
      for (let j = 0; j < rows - 1; j++) {
        const u = (us[i] + us[i + 1]) / 2;
        const v = (vs[j] + vs[j + 1]) / 2;
        const inside = (r: BodyRegion) => u > r.u[0] && u < r.u[1] && v > r.v[0] && v < r.v[1];
        const region = regions.find(inside) ?? (inside(cladding) && !insideArch(u) ? cladding : undefined);
        const material = region?.material ?? paint;
        const a = i * rows + j;
        const list = byMaterial.get(material) ?? [];
        list.push(a, a + rows, a + 1, a + 1, a + rows, a + rows + 1);
        byMaterial.set(material, list);
      }
    }

    return [...byMaterial].map(([material, indices]) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geometry.setIndex(indices);
      return { material, geometry };
    });
  }

  /** Cinta fina pegada a la superficie: juntas de puertas, lamas, luces... */
  ribbon(path: [number, number][], width: number, lift = 0.004) {
    const points: THREE.Vector3[] = [];
    const normals: THREE.Vector3[] = [];
    const steps = this.simple ? 3 : 10;
    for (let k = 0; k < path.length - 1; k++) {
      for (let s = k ? 1 : 0; s <= steps; s++) {
        const u = THREE.MathUtils.lerp(path[k][0], path[k + 1][0], s / steps);
        const v = THREE.MathUtils.lerp(path[k][1], path[k + 1][1], s / steps);
        const n = this.normal(u, v);
        points.push(this.point(u, v).addScaledVector(n, lift));
        normals.push(n);
      }
    }
    return stripAlong(points, normals, width);
  }

  /** Labio aerodinámico que sigue el borde inferior: splitter, faldones y difusor. */
  lip(u0: number, u1: number, reach: number, thickness: number, drop: number) {
    const rings: THREE.Vector3[][] = [];
    const steps = this.simple ? 8 : 24;
    for (let i = 0; i <= steps; i++) {
      const u = THREE.MathUtils.lerp(u0, u1, i / steps);
      const base = this.point(u, 0);
      const out = this.normal(u, 0.5).setY(0).normalize();
      const at = (distance: number, height: number) =>
        base.clone().addScaledVector(out, distance).setY(base.y - drop + height);
      rings.push([
        at(-0.12, 0), at(reach * 0.8, 0), at(reach, thickness * 0.5), at(reach * 0.8, thickness), at(-0.12, thickness + drop),
      ]);
    }
    return gridGeometry(rings);
  }
}

function bisect(f: (t: number) => number, low: number, high: number) {
  for (let i = 0; i < 26; i++) {
    const middle = (low + high) / 2;
    if (f(middle) < 0) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** Divisiones uniformes más los bordes exactos de cada zona. */
function divisions(max: number, steps: number, extra: number[]) {
  const values = Array.from({ length: max * steps + 1 }, (_, i) => i / steps);
  const all = [...values, ...extra].sort((a, b) => a - b);
  return all.filter((value, i) => i === 0 || value - all[i - 1] > 1e-6);
}

function stripAlong(points: THREE.Vector3[], normals: THREE.Vector3[], width: number) {
  const rings = points.map((point, i) => {
    const direction = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]);
    const side = direction.cross(normals[i]).normalize().multiplyScalar(width / 2);
    return [point.clone().add(side), point.clone().sub(side)];
  });
  return gridGeometry(rings);
}

/** Une filas de puntos en una malla. */
export function gridGeometry(rings: THREE.Vector3[][]) {
  const columns = rings[0].length;
  const indices: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < columns - 1; j++) {
      const a = i * columns + j;
      indices.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
    }
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(rings.flat());
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
