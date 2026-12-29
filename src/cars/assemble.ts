import * as THREE from 'three';
import { CarBody, gridGeometry, type BodyNet, type BodyRegion, type WheelArch } from './carBody';
import { createMaterials, createWheel, PartList, type CarMaterials } from './parts';

/** Todo lo que distingue a un coche de otro. */
export interface CarDesign {
  net: BodyNet;
  wheel: { radius: number; width: number; x: number; front: number; rear: number };
  /** Hueco entre la rueda y la aleta. */
  archGap: number;
  /** Altura (v) hasta la que llega el plástico negro de los bajos. */
  cladding: number;
  /** Altura del fondo plano. */
  floor: number;
  mirror: [x: number, y: number, z: number];
  accent?: string;
  regions: (m: CarMaterials) => BodyRegion[];
  details: (body: CarBody, parts: PartList, m: CarMaterials) => void;
}

/** Monta un coche. `simple` crea la versión ligera de los rivales. */
export function assembleCar(design: CarDesign, color: string, simple: boolean) {
  const m = createMaterials(color, design.accent);
  const body = new CarBody(design.net, simple);
  const parts = new PartList();
  const { wheel } = design;
  const arches: WheelArch[] = [wheel.front, wheel.rear].map((z) => ({
    z,
    y: wheel.radius,
    radius: wheel.radius + design.archGap,
  }));

  const cladding = { u: [0, body.uMax], v: [0, design.cladding], material: m.black } as BodyRegion;
  for (const { geometry, material } of body.build(m.paint, design.regions(m), cladding, arches)) {
    parts.addMirrored(geometry, material);
  }
  design.details(body, parts, m);

  for (const arch of arches) {
    parts.addMirrored(archTrim(body, arch, simple), m.black);
    parts.addMirrored(archLiner(arch, wheel.x - 0.105), m.black);
  }

  const [x, y, z] = design.mirror;
  const mirror = new THREE.SphereGeometry(0.1, simple ? 8 : 20, simple ? 6 : 14).scale(1.15, 0.72, 0.85);
  parts.addMirrored(mirror.clone().translate(x, y, z), m.paint);
  parts.addMirrored(mirror.clone().scale(0.93, 0.93, 0.4).translate(x, y, z - 0.065), m.glass);
  parts.addMirrored(new THREE.CapsuleGeometry(0.02, 0.16, 2, 6).rotateZ(1.25).translate(x - 0.12, y - 0.06, z + 0.02), m.black);

  // Fondo plano para que no se vea el interior desde abajo
  const length = wheel.front - wheel.rear + 1.3;
  parts.add(new THREE.PlaneGeometry(1.2, length).rotateX(Math.PI / 2).translate(0, design.floor, 0), m.black);

  const wheels = [wheel.front, wheel.rear].flatMap((axle) =>
    [1, -1].map((side) => {
      const mesh = createWheel(wheel.radius, wheel.width, m, simple);
      if (side < 0) mesh.rotation.y = Math.PI; // la cara exterior mira hacia fuera
      const spinner = new THREE.Group();
      spinner.add(mesh);
      const pivot = new THREE.Group();
      pivot.position.set(side * wheel.x, wheel.radius, axle);
      pivot.add(spinner);
      return { pivot, spinner, front: axle > 0 };
    }),
  );
  return { body: simple ? parts.toSimpleGroup(m) : parts.toGroup(), wheels, wheelRadius: wheel.radius };
}

/** Moldura del paso de rueda, siguiendo la curva de la aleta. */
function archTrim(body: CarBody, arch: WheelArch, simple: boolean) {
  const points: THREE.Vector3[] = [];
  const steps = simple ? 10 : 24;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI;
    const z = arch.z + Math.cos(angle) * arch.radius;
    const y = arch.y + Math.sin(angle) * arch.radius;
    const { u, v } = body.findOnSide(z, y);
    points.push(new THREE.Vector3(body.point(u, v).x - 0.005, y, z));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), simple ? 12 : 40, 0.026, simple ? 4 : 8);
}

/** Interior oscuro del paso de rueda. */
function archLiner(arch: WheelArch, x: number) {
  return new THREE.CylinderGeometry(arch.radius, arch.radius, 0.45, 16, 1, true, 0, Math.PI)
    .rotateZ(Math.PI / 2)
    .translate(x, arch.y, arch.z);
}

/** Alerón curvo. `drop` es lo que bajan las puntas y `rise` lo que sube el borde de salida. */
export function spoiler(width: number, y: number, z: number, chord: number, drop: number, rise = 0.035) {
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= 16; i++) {
    const t = (i / 16) * 2 - 1;
    const x = (t * width) / 2;
    const top = y - t * t * drop;
    const front = z + t * t * 0.05;
    const at = (height: number, back: number) => new THREE.Vector3(x, top + height, front - back * chord);
    rings.push([at(0, 0), at(rise * 0.7 + 0.01, 0.35), at(rise + 0.005, 1), at(rise - 0.02, 1), at(rise * 0.2 - 0.03, 0.35), at(0, 0)]);
  }
  return gridGeometry(rings);
}

/** Soporte o placa lateral fina, con el canto delantero inclinado. */
export function fin(x: number, y0: number, y1: number, z0: number, z1: number, lean = 0.08) {
  const shape = new THREE.Shape([
    new THREE.Vector2(z0, y0), new THREE.Vector2(z1, y0), new THREE.Vector2(z1 - lean, y1), new THREE.Vector2(z0 - lean, y1),
  ]);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x, 0, 0);
}

export function exhaust(x: number, y: number, z: number, radius: number) {
  return new THREE.CylinderGeometry(radius, radius, 0.2, 14, 1, true).rotateX(Math.PI / 2).translate(x, y, z);
}

/** Faro redondo apoyado en la carrocería: aro y cristal. */
export function roundLamp(body: CarBody, u: number, v: number, radius: number, lift: number) {
  const place = (geometry: THREE.BufferGeometry, out: number) => {
    const p = body.point(u, v);
    // Mira al frente aunque la carrocería se curve
    return geometry.rotateX(Math.PI / 2).translate(p.x, p.y, p.z + out);
  };
  return {
    housing: place(new THREE.CylinderGeometry(radius * 1.18, radius * 0.9, 0.12, 20), lift),
    glass: place(new THREE.SphereGeometry(radius, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1), lift + 0.055),
  };
}
