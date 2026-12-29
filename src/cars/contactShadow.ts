import * as THREE from 'three';

let material: THREE.MeshBasicMaterial | undefined;

/** Mancha oscura bajo el coche: oclusión precalculada que lo asienta en el suelo. */
export function contactShadow(length: number) {
  material ??= createMaterial();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.7, length * 1.16).rotateX(-Math.PI / 2), material);
  shadow.position.y = 0.012;
  return shadow;
}

function createMaterial() {
  const width = 64;
  const height = 128;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Rectángulo redondeado que se difumina hacia el borde
      const dx = Math.max(Math.abs(x / width - 0.5) - 0.24, 0) / 0.24;
      const dy = Math.max(Math.abs(y / height - 0.5) - 0.36, 0) / 0.13;
      const fade = Math.max(1 - Math.hypot(dx, dy), 0);
      data[(y * width + x) * 4 + 3] = 215 * fade * fade * (3 - 2 * fade);
    }
  }
  const map = new THREE.DataTexture(data, width, height);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
