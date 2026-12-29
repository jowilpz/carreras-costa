import * as THREE from 'three';

export type Range = [from: number, to: number];

export interface TrackLayout {
  /** Puntos por los que pasa la pista: x, altura, z. */
  points: [number, number, number][];
  /** Primer y último punto de la lista que forman el puente y el túnel. */
  bridge: Range;
  tunnel: Range;
}

export interface StripOptions {
  /** Perfil [desplazamiento lateral, altura] de izquierda a derecha en cada muestra. */
  profile: (index: number) => [number, number][];
  material: THREE.Material;
  /** Metros de largo que cubre la textura. */
  tile: number;
  /** Metros de ancho que cubre la textura. Sin él, ocupa todo el perfil. */
  tileAcross?: number;
  range?: Range;
  /** Brillo de cada vértice, para luz precalculada. */
  brightness?: (index: number, offset: number, height: number) => number;
  castShadow?: boolean;
}

const SAMPLE_SPACING = 3; // m entre muestras
const NARROW_WALL = 10; // m del centro al muro en puente y túnel

/** Trazado cerrado: dónde está la pista, hacia dónde va y dónde están sus muros. */
export class Track {
  readonly halfWidth = 8;
  readonly points: THREE.Vector3[];
  /** Dirección de la marcha, sin contar la pendiente. */
  readonly tangents: THREE.Vector3[];
  /** Vector hacia la derecha de la marcha. */
  readonly rights: THREE.Vector3[];
  /** Metros que sube la pista por cada metro de avance. */
  readonly slopes: number[];
  /** Distancia del centro al muro. */
  readonly walls: number[];
  readonly length: number;
  readonly bridge: Range;
  readonly tunnel: Range;

  constructor(layout: TrackLayout) {
    const controls = layout.points.map((p) => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(controls, true, 'centripetal');
    curve.arcLengthDivisions = 4000;
    this.length = curve.getLength();
    const count = Math.round(this.length / SAMPLE_SPACING);
    this.points = curve.getSpacedPoints(count).slice(0, count); // el último repite el primero

    const across = (i: number) => this.at(this.points, i + 1).clone().sub(this.at(this.points, i - 1));
    this.tangents = this.points.map((_, i) => across(i).setY(0).normalize());
    this.rights = this.tangents.map((t) => new THREE.Vector3(-t.z, 0, t.x));
    this.slopes = this.points.map((_, i) => across(i).y / across(i).setY(0).length());

    const closest = (target: THREE.Vector3) => {
      const distances = this.points.map((p) => p.distanceToSquared(target));
      return distances.indexOf(Math.min(...distances));
    };
    this.bridge = [closest(controls[layout.bridge[0]]), closest(controls[layout.bridge[1]])];
    this.tunnel = [closest(controls[layout.tunnel[0]]), closest(controls[layout.tunnel[1]])];

    // Los muros se cierran poco a poco antes del puente y del túnel
    this.walls = this.points.map((_, i) => {
      const outside = Math.min(...[this.bridge, this.tunnel].map(([a, b]) => Math.max(a - i, i - b, 0)));
      return THREE.MathUtils.lerp(NARROW_WALL, 13, THREE.MathUtils.smoothstep(outside, 2, 20));
    });
  }

  at<T>(list: T[], i: number) {
    return list[(i + list.length) % list.length];
  }

  headingAt(index: number) {
    const t = this.tangents[index];
    return Math.atan2(t.x, t.z);
  }

  /** Punto a un lado de la pista; `offset` positivo es a la derecha. */
  pointBeside(index: number, offset: number) {
    return this.points[index].clone().addScaledVector(this.rights[index], offset);
  }

  /** 0 fuera del túnel, 1 bien dentro. */
  insideTunnel(index: number) {
    const depth = Math.min(index - this.tunnel[0], this.tunnel[1] - index);
    return THREE.MathUtils.smoothstep(depth, -2, 8);
  }

  /** Punto de la pista más cercano, buscando alrededor del último conocido. */
  locate(x: number, z: number, hint: number) {
    const n = this.points.length;
    let index = hint;
    let best = Infinity;
    for (let step = -8; step <= 8; step++) {
      const i = (hint + step + n) % n;
      const distance = (this.points[i].x - x) ** 2 + (this.points[i].z - z) ** 2;
      if (distance < best) {
        best = distance;
        index = i;
      }
    }
    const p = this.points[index];
    const right = this.rights[index];
    const forward = this.tangents[index];
    const offset = (x - p.x) * right.x + (z - p.z) * right.z;
    const along = (x - p.x) * forward.x + (z - p.z) * forward.z;
    return { index, offset, along, y: p.y + this.slopes[index] * along };
  }

  /** Extruye un perfil a lo largo de la pista: calzada, muros, tablero, bóveda... */
  strip({ profile, material, tile, tileAcross, range, brightness, castShadow = false }: StripOptions) {
    const n = this.points.length;
    const [from, to] = range ?? [0, n];
    const tiles = Math.round(this.length / tile); // número entero: sin corte en la meta
    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    for (let i = from; i <= to; i++) {
      const index = i % n;
      const p = this.points[index];
      const r = this.rights[index];
      const row = profile(index);
      row.forEach(([offset, y], j) => {
        positions.push(p.x + r.x * offset, p.y + y, p.z + r.z * offset);
        uvs.push(tileAcross ? offset / tileAcross : j / (row.length - 1), (i / n) * tiles);
        if (brightness) {
          const light = brightness(index, offset, y);
          colors.push(light, light, light);
        }
        if (i < to && j < row.length - 1) {
          const a = (i - from) * row.length + j;
          const b = a + row.length;
          indices.push(a, a + 1, b, a + 1, b + 1, b);
        }
      });
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    if (brightness) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    return mesh;
  }
}
