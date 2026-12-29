import type { CarPhysics } from '../game/carPhysics';
import { isPuddle } from '../world/puddles';
import { smooth, type Mixer } from './mixer';
import { oneShots } from './oneShots';

/** Ruido continuo pasado por un filtro. Su volumen sube y baja según lo que haga el coche. */
class NoiseLoop {
  readonly filter: BiquadFilterNode;
  private gain: GainNode;

  constructor(private mixer: Mixer, type: BiquadFilterType, frequency: number, Q = 0.7) {
    const { context, noise, effects } = mixer;
    const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
    this.filter = new BiquadFilterNode(context, { type, frequency, Q });
    this.gain = new GainNode(context, { gain: 0 });
    source.connect(this.filter).connect(this.gain).connect(effects);
    source.start(0, Math.random());
  }

  set(volume: number, frequency: number) {
    smooth(this.gain.gain, volume, this.mixer.context);
    smooth(this.filter.frequency, frequency, this.mixer.context);
  }
}

/** Viento, neumáticos, arena, nitro, golpes y charcos del coche del jugador. */
export class RoadSounds {
  private wind: NoiseLoop;
  private squeal: NoiseLoop[];
  private sand: NoiseLoop;
  private boost: NoiseLoop;
  private lastHit = 0;
  private wasOnPuddle = false;
  private wasNitro = false;

  constructor(private mixer: Mixer) {
    this.wind = new NoiseLoop(mixer, 'lowpass', 400);
    this.squeal = [new NoiseLoop(mixer, 'bandpass', 850, 14), new NoiseLoop(mixer, 'bandpass', 1270, 18)];
    this.sand = new NoiseLoop(mixer, 'bandpass', 500, 0.6);
    this.boost = new NoiseLoop(mixer, 'bandpass', 1200, 0.8);
  }

  update(car: CarPhysics) {
    const speed = Math.min(car.speed / 85, 1);
    this.wind.set(0.3 * speed ** 2, 250 + 900 * speed);

    // El chirrido sube de tono con la velocidad y de volumen con el ángulo del derrape
    const sliding = car.driftSide && !car.offroad ? Math.min(Math.abs(car.slip) / 0.5, 1) : 0;
    const waver = Math.sin(performance.now() / 70) * 25;
    this.squeal.forEach((loop, i) => loop.set(sliding * 1.8, (780 + i * 430) * (0.85 + speed * 0.4) + waver));

    this.sand.set(car.offroad ? 0.55 * Math.min(car.speed / 20, 1) : 0, 350 + 500 * speed);
    this.boost.set(car.nitroOn ? 0.45 : 0, 1100);
    if (car.nitroOn && !this.wasNitro) oneShots.nitro(this.mixer);
    this.wasNitro = car.nitroOn;

    // `hit` salta al golpear y luego baja solo: rozar el muro no repite el golpe
    if (car.hit > this.lastHit + 0.08) oneShots.crash(this.mixer, car.hit);
    this.lastHit = car.hit;

    const onPuddle = car.speed > 10 && isPuddle(car.x, car.y, car.z);
    if (onPuddle && !this.wasOnPuddle) oneShots.splash(this.mixer, 0.4 + speed * 0.6);
    this.wasOnPuddle = onPuddle;
  }
}
