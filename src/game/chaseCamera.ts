import * as THREE from 'three';
import type { Track } from '../world/track';
import { damp, wrapAngle, type CarPhysics } from './carPhysics';

/** Cámara trasera: se aleja y abre el FOV con la velocidad. */
export class ChaseCamera {
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.5, 3200);
  private angle = 0;
  private distance = 6.4;
  private fov = 48;
  private time = 0;

  constructor(private track: Track) {}

  snapTo(car: CarPhysics) {
    this.angle = car.course;
    this.update(car, 0);
  }

  update(car: CarPhysics, dt: number) {
    this.time += dt;
    const ratio = car.speed / car.topSpeed;

    // Sigue la dirección de avance y un poco la del morro: al derrapar se ve el costado
    const target = car.course + car.slip * 0.3;
    this.angle += wrapAngle(target - this.angle) * (1 - Math.exp(-7 * dt));
    this.distance = damp(this.distance, 6.4 + ratio * 1.6 + (car.nitroOn ? 0.7 : 0), 4, dt);
    this.fov = damp(this.fov, 48 + ratio * 20 + (car.nitroOn ? 7 : 0), 4, dt);

    const sin = Math.sin(this.angle);
    const cos = Math.cos(this.angle);
    const shake = 0.012 * ratio ** 3 + 0.1 * car.hit + (car.offroad ? 0.03 * ratio : 0);
    this.camera.position.set(
      car.x - sin * this.distance + Math.sin(this.time * 47) * shake,
      car.y + 2.5 - car.slope * this.distance * 0.8 + Math.sin(this.time * 61) * shake,
      car.z - cos * this.distance,
    );
    this.stayInTunnel(car.trackIndex);
    this.camera.lookAt(car.x + sin * 5, car.y + 0.5 + car.slope * 5, car.z + cos * 5);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  /** Evita que la cámara atraviese la pared del túnel. */
  private stayInTunnel(hint: number) {
    const { position } = this.camera;
    const { index, offset } = this.track.locate(position.x, position.z, hint);
    if (!this.track.insideTunnel(index)) return;
    const inside = Math.min(Math.max(offset, -9.4), 9.4);
    position.addScaledVector(this.track.rights[index], inside - offset);
  }
}
