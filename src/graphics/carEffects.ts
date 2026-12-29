import type { CarPhysics } from '../game/carPhysics';
import { isPuddle } from '../world/puddles';
import type { Particles, ParticleKind } from './particles';

const smoke: ParticleKind = { color: [0.42, 0.36, 0.34], life: 1.1, size: [0.6, 3.2], opacity: 0.42, gravity: -0.8, drag: 1.6, glow: false };
const dust: ParticleKind = { color: [0.4, 0.27, 0.15], life: 1, size: [0.5, 3], opacity: 0.4, gravity: -0.3, drag: 1.8, glow: false };
const splash: ParticleKind = { color: [0.5, 0.45, 0.42], life: 0.5, size: [0.16, 1.15], opacity: 0.3, gravity: 9, drag: 0.6, glow: false };
const spark: ParticleKind = { color: [9, 4.2, 1.1], life: 0.5, size: [0.1, 0.03], opacity: 1, gravity: 12, drag: 0.5, glow: true };
const flame: ParticleKind = { color: [0.5, 1.7, 5], life: 0.13, size: [0.42, 0.1], opacity: 0.9, gravity: 0, drag: 0, glow: true };

const spread = (amount: number) => (Math.random() - 0.5) * 2 * amount;

/** Lanza las partículas de un coche según lo que esté haciendo. */
export class CarEffects {
  private lastHit = 0;

  constructor(private particles: Particles) {}

  /** `amount` reduce la cantidad en calidad baja y en los coches lejanos. */
  update(car: CarPhysics, dt: number, amount: number) {
    const sin = Math.sin(car.heading);
    const cos = Math.cos(car.heading);
    const vx = Math.sin(car.course) * car.speed;
    const vz = Math.cos(car.course) * car.speed;
    /** Punto del coche: `long` hacia el morro y `side` hacia la derecha. */
    const place = (long: number, side: number) => [car.x + sin * long - cos * side, car.z + cos * long + sin * side] as const;
    /** Punto al azar entre la posición anterior del coche y la actual, para que no salgan a saltos. */
    const lag = () => Math.random() * dt;
    const count = (perSecond: number) => Math.floor(perSecond * amount * dt + Math.random());
    const rear = -car.config.length * 0.3;

    for (const side of [-0.85, 0.85]) {
      const [x, z] = place(rear, side);
      if (car.driftSide && Math.abs(car.slip) > 0.15) {
        for (let i = count(80); i > 0; i--) {
          const back = lag();
          this.particles.emit(smoke, x - vx * back + spread(0.2), car.y + 0.2, z - vz * back + spread(0.2), vx * 0.25 + spread(1), 0.6 + Math.random(), vz * 0.25 + spread(1));
        }
      }
      if (car.offroad && car.speed > 8) {
        for (let i = count(40); i > 0; i--) {
          const back = lag();
          this.particles.emit(dust, x - vx * back + spread(0.3), car.y + 0.15, z - vz * back + spread(0.3), vx * 0.3 + spread(1.5), 0.8 + Math.random(), vz * 0.3 + spread(1.5));
        }
      }
      if (car.speed > 10 && isPuddle(x, car.y, z)) {
        const out = Math.sign(side) * (2 + car.speed * 0.05);
        for (let i = count(150); i > 0; i--) {
          const back = lag();
          this.particles.emit(splash, x - vx * back, car.y + 0.1, z - vz * back, vx * 0.55 - cos * out + spread(1.4), 2 + Math.random() * 2.6, vz * 0.55 + sin * out + spread(1.4));
        }
      }
      if (car.nitroOn) {
        const [ex, ez] = place(-car.config.length * 0.49, side * 0.65);
        for (let i = count(110); i > 0; i--) {
          const push = 1 + Math.random() * 8;
          this.particles.emit(flame, ex, car.y + 0.42, ez, vx - sin * push, spread(0.3), vz - cos * push);
        }
      }
    }

    // Chispas al golpear: del lado del muro o repartidas si es contra otro coche
    if (car.hit > 0.08 && car.hit >= this.lastHit) {
      const side = Math.abs(car.offset) > 7 ? Math.sign(car.offset) : spread(1);
      const [x, z] = place(1.2, side * 1.05);
      for (let i = Math.ceil((4 + car.hit * 22) * amount); i > 0; i--) {
        this.particles.emit(spark, x, car.y + 0.5, z, vx * 0.75 + cos * side * 4 + spread(3), 1 + Math.random() * 4, vz * 0.75 - sin * side * 4 + spread(3));
      }
    }
    this.lastHit = car.hit;
  }
}
