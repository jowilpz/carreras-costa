import type { Track } from '../world/track';
import { damp, wrapAngle, type CarPhysics, type Controls } from './carPhysics';

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Conduce un coche con los mismos controles que el jugador. */
export class Autopilot {
  readonly controls: Controls = { steer: 0, brake: false, nitro: false, throttle: 1 };
  /** Posición lateral que intenta seguir; positiva a la derecha. */
  private lane: number;
  /** Curvatura de la pista en cada muestra (1/radio); positiva si gira a la derecha. */
  private bends: number[];

  constructor(track: Track, readonly skill: number, private favouriteLane: number) {
    this.lane = favouriteLane;
    const spacing = track.length / track.points.length;
    this.bends = track.points.map((_, i) => {
      const from = Math.atan2(track.at(track.tangents, i - 4).x, track.at(track.tangents, i - 4).z);
      const to = Math.atan2(track.at(track.tangents, i + 4).x, track.at(track.tangents, i + 4).z);
      return -wrapAngle(to - from) / (8 * spacing);
    });
  }

  update(car: CarPhysics, others: CarPhysics[], track: Track, dt: number) {
    const n = track.points.length;
    const bendAt = (ahead: number) => this.bends[(car.trackIndex + Math.round(ahead) + n) % n];

    // Trazada: por el interior de la curva que viene, esquivando a quien vaya delante
    const inside = clamp(bendAt(car.speed * 0.2) * 420, -4, 4);
    let wanted = clamp(this.favouriteLane * (1 - Math.abs(inside) / 6) + inside, -6, 6);
    wanted = this.avoid(car, others, track, wanted);
    this.lane = damp(this.lane, wanted, 1.8, dt);

    const target = (car.trackIndex + Math.round((9 + car.speed * 0.38) / 3)) % n;
    const p = track.pointBeside(target, this.lane);
    const error = wrapAngle(Math.atan2(p.x - car.x, p.z - car.z) - car.course);
    this.controls.steer = clamp(-error * 9, -1, 1);

    // Velocidad que permiten las curvas próximas, contando con la distancia para frenar
    let limit = Infinity;
    for (let ahead = 0; ahead < 34; ahead += 2) {
      const corner = Math.sqrt((car.config.handling * 0.94) / Math.max(Math.abs(bendAt(ahead)), 1e-4)) * this.skill;
      limit = Math.min(limit, Math.sqrt(corner ** 2 + 2 * 17 * ahead * 3));
    }
    const tooFast = car.speed - limit;
    this.controls.throttle = tooFast > 0 ? 0 : 1;
    // Frena recto: frenar girando iniciaría un derrape
    this.controls.brake = tooFast > 1.5 && Math.abs(this.controls.steer) < 0.3;

    // Nitro en las rectas; se recarga solo, despacio
    car.nitro = Math.min(car.nitro + dt / 40, 1);
    const straight = limit > car.topSpeed * 1.1;
    this.controls.nitro = straight && (car.nitroOn || car.nitro > 0.5);
  }

  /** Cambia de carril si hay un coche más lento justo delante. */
  private avoid(car: CarPhysics, others: CarPhysics[], track: Track, wanted: number) {
    const n = track.points.length;
    for (const other of others) {
      if (other === car) continue;
      const ahead = ((other.trackIndex - car.trackIndex + n * 1.5) % n) - n / 2; // en muestras de 3 m
      const closing = car.speed - other.speed;
      if (ahead < -1 || ahead > 4 + closing * 0.5 || Math.abs(other.offset - wanted) > 2.7) continue;
      const side = other.offset > 0 ? -1 : 1; // pasa por donde hay más sitio
      wanted = clamp(other.offset + side * 3.1, -track.halfWidth + 1.2, track.halfWidth - 1.2);
    }
    return wanted;
  }
}
