import * as THREE from 'three';
import type { CarPhysics } from './carPhysics';

const up = new THREE.Vector3(0, 1, 0);

/**
 * Cámara de los menús: enseña el coche a la derecha del panel.
 * `turning` da la vuelta completa (garaje); si no, se balancea frente al morro.
 */
export function showcaseCar(camera: THREE.PerspectiveCamera, car: CarPhysics, time: number, turning: boolean) {
  const angle = car.course + 0.65 + (turning ? time * 0.4 : Math.sin(time * 0.25) * 0.35);
  const target = new THREE.Vector3(car.x, car.y + 0.75, car.z);
  camera.position.set(car.x + Math.sin(angle) * 8, car.y + 1.7, car.z + Math.cos(angle) * 8);
  // Mira un poco a la izquierda del coche para dejar sitio al panel
  const toRight = target.clone().sub(camera.position).cross(up).normalize();
  camera.lookAt(target.addScaledVector(toRight, -1.5));
  camera.fov = 36;
  camera.updateProjectionMatrix();
}
