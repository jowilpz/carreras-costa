import type { CarConfig } from '../config/cars';
import type { Track } from '../world/track';

export interface Controls {
  /** -1 izquierda, 1 derecha */
  steer: number;
  brake: boolean;
  nitro: boolean;
  /** 0 a 1. El jugador siempre acelera a fondo. */
  throttle: number;
}

const CRUISE = 0.9; // parte de la velocidad máxima que se alcanza sin nitro
const MIN_TURN_RADIUS = 11; // m
const DRIFT_MIN_SPEED = 18; // m/s
const NITRO_DURATION = 2.8; // s con el depósito lleno
const NITRO_FILL_TIME = 3.2; // s derrapando a fondo para llenarlo
const OFFROAD_SPEED = 28; // m/s

/** Acerca un valor a su objetivo de forma suave e independiente de los FPS. */
export function damp(value: number, target: number, rate: number, dt: number) {
  return target + (value - target) * Math.exp(-rate * dt);
}

/**
 * Física arcade: el coche avanza a `speed` en la dirección `course`.
 * `slip` es el ángulo extra de la carrocería respecto a esa dirección (el derrape).
 * Ángulo 0 mira hacia +Z y crece hacia la izquierda.
 */
export class CarPhysics {
  x = 0;
  y = 0;
  z = 0;
  speed = 0;
  course = 0;
  slip = 0;
  steer = 0;
  driftSide = 0; // 0 = sin derrape, -1 izquierda, 1 derecha
  nitro = 0.35;
  nitroOn = false;
  offroad = false;
  /** Inclinación de la pista en el sentido de la marcha. */
  slope = 0;
  /** Fuerza del último golpe con el muro, de 0 a 1. */
  hit = 0;
  /** Aceleración real, para inclinar la carrocería. */
  accel = 0;
  trackIndex = 0;
  /** Metros desde el centro de la pista (derecha positiva) y desde la muestra `trackIndex`. */
  offset = 0;
  along = 0;
  /** Multiplica la velocidad máxima. Lo usan los rivales para no escaparse. */
  pace = 1;

  constructor(readonly config: CarConfig) {}

  get heading() {
    return this.course + this.slip;
  }

  get topSpeed() {
    return this.config.topSpeed / 3.6;
  }

  placeOnTrack(track: Track, index: number, offset = 0) {
    const p = track.pointBeside(index, offset);
    this.trackIndex = index;
    this.x = p.x;
    this.y = p.y;
    this.z = p.z;
    this.offset = offset;
    this.along = this.hit = this.accel = 0;
    this.nitroOn = this.offroad = false;
    this.course = track.headingAt(index);
    this.slope = track.slopes[index];
    this.speed = this.slip = this.steer = this.driftSide = 0;
  }

  update(controls: Controls, track: Track, dt: number) {
    const previousSpeed = this.speed;
    const agility = 1700 / this.config.weight;

    const steerRate = (controls.steer === 0 ? 9 : 6.5) * Math.sqrt(agility);
    this.steer = damp(this.steer, controls.steer, steerRate, dt);

    this.updateDrift(controls);
    this.updateSpeed(controls, dt, agility);
    this.updateDirection(dt, agility);

    this.x += Math.sin(this.course) * this.speed * dt;
    this.z += Math.cos(this.course) * this.speed * dt;
    this.stayInside(track, dt);

    this.accel = (this.speed - previousSpeed) / dt;
  }

  private updateDrift(controls: Controls) {
    if (!this.driftSide) {
      const canStart = controls.brake && Math.abs(controls.steer) > 0.3 && this.speed > DRIFT_MIN_SPEED;
      if (canStart) this.driftSide = Math.sign(controls.steer);
    } else if (!controls.brake || this.speed < DRIFT_MIN_SPEED * 0.8) {
      this.driftSide = 0;
    }
  }

  private updateSpeed(controls: Controls, dt: number, agility: number) {
    const drifting = this.driftSide !== 0;
    const sliding = Math.min(Math.abs(this.slip) / 0.55, 1);

    // Nitro: se gasta al usarlo y se carga derrapando
    this.nitroOn = controls.nitro && this.nitro > (this.nitroOn ? 0 : 0.05);
    if (this.nitroOn) this.nitro -= dt / NITRO_DURATION;
    else if (drifting) this.nitro += (sliding * dt) / NITRO_FILL_TIME;
    this.nitro = Math.min(Math.max(this.nitro, 0), 1);

    const limit = this.topSpeed * this.pace * (this.nitroOn ? 1 : CRUISE);
    const braking = controls.brake && !drifting;

    if (braking) {
      this.speed -= 30 * Math.sqrt(agility) * dt;
    } else if (controls.throttle === 0) {
      this.speed -= 7 * dt;
    } else if (this.speed <= limit) {
      const power = this.config.acceleration + (this.nitroOn ? 11 : 0);
      const push = controls.throttle * power * (1 - (this.speed / (limit * 1.04)) ** 2);
      this.speed = Math.min(this.speed + push * dt, limit);
    } else {
      this.speed = damp(this.speed, limit, 0.7, dt); // al acabar el nitro se pierde poco a poco
    }

    // Derrapar frena: así también sirve para entrar en curvas lentas
    if (drifting) this.speed -= this.speed * 0.26 * sliding * dt;
    if (this.offroad && this.speed > OFFROAD_SPEED) this.speed = damp(this.speed, OFFROAD_SPEED, 1.3, dt);
    this.speed = Math.max(this.speed, 0);
  }

  private updateDirection(dt: number, agility: number) {
    // A poca velocidad limita el radio de giro; a mucha, el agarre
    const maxTurn = Math.min(this.speed / MIN_TURN_RADIUS, this.config.handling / Math.max(this.speed, 1));
    let turn = this.steer * maxTurn;
    let slipTarget = -this.steer * 0.07;

    if (this.driftSide) {
      // Girar hacia dentro cierra la curva y girar hacia fuera la abre
      const inward = this.steer * this.driftSide;
      turn = this.driftSide * maxTurn * Math.max(0.55 + 0.95 * inward, 0);
      slipTarget = -this.driftSide * (0.34 + 0.26 * inward);
    }

    this.course -= turn * dt;
    this.slip = damp(this.slip, slipTarget, 5 * Math.sqrt(agility), dt);
  }

  private stayInside(track: Track, dt: number) {
    const place = track.locate(this.x, this.z, this.trackIndex);
    this.trackIndex = place.index;
    this.y = place.y;
    this.offset = place.offset;
    this.along = place.along;
    this.slope = damp(this.slope, track.slopes[place.index], 10, dt);
    this.offroad = Math.abs(place.offset) > track.halfWidth + 1;
    this.hit = Math.max(this.hit - dt * 3, 0);

    // De lado el coche ocupa más ancho
    const limit = track.walls[place.index] - 1.1 - 1.3 * Math.sin(Math.min(Math.abs(this.slip), 1));
    if (Math.abs(place.offset) <= limit) return;

    // Devuelve el coche al borde y lo endereza en el sentido de la pista
    const side = Math.sign(place.offset);
    const excess = place.offset - side * limit;
    const right = track.rights[place.index];
    this.x -= right.x * excess;
    this.z -= right.z * excess;

    const angle = wrapAngle(this.course - track.headingAt(place.index));
    const towardsWall = -Math.sin(angle) * side;
    if (towardsWall <= 0) return;
    this.hit = Math.max(this.hit, Math.min((towardsWall * this.speed) / 25, 1));
    this.speed *= 1 - Math.min(towardsWall * 0.9, 0.6);
    // Sale rozando el muro; la carrocería termina de girar poco a poco
    const newCourse = track.headingAt(place.index) + side * 0.05;
    this.slip = Math.min(Math.max(this.slip + wrapAngle(this.course - newCourse), -0.6), 0.6);
    this.course = newCourse;
    this.driftSide = 0;
  }
}

export function wrapAngle(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
