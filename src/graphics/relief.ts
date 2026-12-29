import type * as THREE from 'three';

/** Activa o quita los normal maps de un grupo de objetos. */
export function setRelief(group: THREE.Object3D, on: boolean) {
  group.traverse((object) => {
    const material = (object as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!material) return;
    material.userData.relief ??= material.normalMap;
    const wanted = on ? material.userData.relief : null;
    if (material.normalMap === wanted || !material.userData.relief) return;
    material.normalMap = wanted;
    material.needsUpdate = true;
  });
}
