import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Materiales comunes a todos los coches. */
export function createMaterials(color: string, accent = '#101113') {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.25, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.04 }),
    accent: new THREE.MeshStandardMaterial({ color: accent, roughness: 0.35, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({ color: '#07090c', metalness: 0.6, roughness: 0.06 }),
    black: new THREE.MeshStandardMaterial({ color: '#101113', roughness: 0.55, side: THREE.DoubleSide }),
    tyre: new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ color: '#8d9095', metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }),
    rim: new THREE.MeshStandardMaterial({ color: '#33363b', metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide }),
    headlight: new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#e8f2ff', emissiveIntensity: 2.2, side: THREE.DoubleSide }),
    taillight: new THREE.MeshStandardMaterial({ color: '#500', emissive: '#ff1408', emissiveIntensity: 1.6, side: THREE.DoubleSide }),
  };
}

export type CarMaterials = ReturnType<typeof createMaterials>;

const simpleRest = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.35, side: THREE.DoubleSide });
const simpleLight = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
const simplePaint = (color: THREE.Color) => new THREE.MeshStandardMaterial({ color, metalness: 0.3, roughness: 0.2 });

/** Junta piezas y las une por material, para dibujar cada coche en pocas llamadas. */
export class PartList {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(geometry: THREE.BufferGeometry, material: THREE.Material) {
    const clean = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(clean.attributes)) {
      if (name !== 'position' && name !== 'normal') clean.deleteAttribute(name);
    }
    this.parts.set(material, [...(this.parts.get(material) ?? []), clean]);
  }

  /** Añade la pieza y su reflejo al otro lado del coche. */
  addMirrored(geometry: THREE.BufferGeometry, material: THREE.Material) {
    this.add(geometry, material);
    const mirrored = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    // Reflejar invierte las caras: se intercambian dos vértices de cada triángulo
    for (const name of ['position', 'normal']) {
      const a = mirrored.attributes[name];
      for (let i = 0; i < a.count; i += 3) {
        const second = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)];
        a.setXYZ(i, -a.getX(i), a.getY(i), a.getZ(i));
        a.setXYZ(i + 1, -a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
        a.setXYZ(i + 2, -second[0], second[1], second[2]);
      }
    }
    this.add(mirrored, material);
  }

  /** Versión ligera: solo pintura, luces y "todo lo demás", con el color en los vértices. */
  toSimpleGroup(m: CarMaterials) {
    const simple = new PartList();
    for (const [material, geometries] of this.parts) {
      const standard = material as THREE.MeshStandardMaterial;
      const isLight = material === m.headlight || material === m.taillight;
      const color = isLight ? standard.emissive.clone().multiplyScalar(standard.emissiveIntensity) : standard.color;
      const target = material === m.paint ? simplePaint(standard.color) : isLight ? simpleLight : simpleRest;
      const merged = mergeGeometries(geometries);
      const colors = new Float32Array(merged.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
      merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      simple.parts.set(target, [...(simple.parts.get(target) ?? []), merged]);
    }
    return simple.toGroup();
  }

  toGroup() {
    const group = new THREE.Group();
    for (const [material, geometries] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
      mesh.castShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

/** Rueda con el eje en X y la cara exterior hacia +X. */
export function createWheel(radius: number, width: number, materials: CarMaterials, simple: boolean) {
  const parts = new PartList();
  const half = width / 2;
  const rimRadius = radius * 0.74;
  // Los perfiles giran sobre Y; luego se tumban para que el eje sea X
  const lathe = (profile: [number, number][], segments = simple ? 18 : 40) =>
    new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments).rotateZ(-Math.PI / 2);

  parts.add(
    lathe([
      [rimRadius, -half * 0.86], [radius * 0.9, -half], [radius * 0.975, -half * 0.86], [radius, -half * 0.6],
      [radius, half * 0.6], [radius * 0.975, half * 0.86], [radius * 0.9, half], [rimRadius, half * 0.86],
    ]),
    materials.tyre,
  );
  parts.add(lathe([[rimRadius * 0.9, -half * 0.8], [rimRadius * 0.92, half * 0.6], [rimRadius, half * 0.84], [rimRadius * 1.02, half * 0.9]]), materials.rim);

  // Cinco radios dobles, curvados hacia dentro en el centro
  for (let i = 0; i < 10; i++) {
    const pair = Math.floor(i / 2) * ((Math.PI * 2) / 5);
    const lean = i % 2 ? 1 : -1;
    const spoke = new THREE.CatmullRomCurve3([
      new THREE.Vector3(half * 0.5, rimRadius * 0.12, lean * rimRadius * 0.05),
      new THREE.Vector3(half * 0.62, rimRadius * 0.55, lean * rimRadius * 0.11),
      new THREE.Vector3(half * 0.8, rimRadius * 0.96, lean * rimRadius * 0.24),
    ]);
    const geometry = new THREE.TubeGeometry(spoke, simple ? 2 : 8, rimRadius * 0.05, simple ? 3 : 6).rotateX(pair);
    parts.add(geometry, materials.metal);
  }
  parts.add(new THREE.SphereGeometry(rimRadius * 0.17, 14, 8).scale(0.5, 1, 1).translate(half * 0.55, 0, 0), materials.metal);
  parts.add(new THREE.CylinderGeometry(rimRadius * 0.74, rimRadius * 0.74, 0.03, simple ? 14 : 32).rotateZ(Math.PI / 2), materials.metal);
  return simple ? parts.toSimpleGroup(materials) : parts.toGroup();
}
