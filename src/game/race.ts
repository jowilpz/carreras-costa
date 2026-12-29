import { CATCH_UP, LAPS } from '../config/race';
import type { Track } from '../world/track';
import { Autopilot } from './autopilot';
import type { CarPhysics, Controls } from './carPhysics';
import { collideCars } from './collisions';

export interface Racer {
  name: string;
  car: CarPhysics;
  /** null = lo conduce el jugador. */
  autopilot: Autopilot | null;
  /** Vueltas completadas. Empieza en -1 porque se sale desde detrás de la meta. */
  lap: number;
  /** Metros recorridos desde la meta. */
  distance: number;
  finishTime: number | null;
  /** Duración de cada vuelta completada. */
  lapTimes: number[];
  /** Segundos casi parado, para recolocar a un rival atascado. */
  stuck: number;
}

const COUNTDOWN = 3; // s
const GRID_GAP = 3; // muestras de pista (3 m) entre puestos de salida

export class Race {
  /** Segundos de carrera; negativo durante la cuenta atrás. */
  time = -COUNTDOWN;
  running = false;
  readonly racers: Racer[] = [];

  constructor(private track: Track) {}

  /** Añade un participante en el siguiente puesto de la parrilla. */
  add(name: string, car: CarPhysics, autopilot: Autopilot | null) {
    const racer: Racer = { name, car, autopilot, lap: -1, distance: 0, finishTime: null, lapTimes: [], stuck: 0 };
    this.racers.push(racer);
    return racer;
  }

  /** Coloca a todos en la parrilla. */
  reset() {
    this.time = -COUNTDOWN;
    this.running = false;
    this.racers.forEach((racer, i) => {
      const { car } = racer;
      const index = this.track.points.length - 3 - i * GRID_GAP;
      car.placeOnTrack(this.track, index, i % 2 ? 3 : -3);
      car.nitro = 0.35;
      car.pace = 1;
      Object.assign(racer, { lap: -1, finishTime: null, lapTimes: [], stuck: 0 });
      this.measure(racer, index);
    });
  }

  update(player: Racer, controls: Controls, dt: number) {
    if (!this.running) return;
    this.time += dt;
    if (this.time < 0) return;

    const cars = this.racers.map((racer) => racer.car);
    for (const racer of this.racers) {
      const { car, autopilot } = racer;
      const before = car.trackIndex;
      if (autopilot) {
        autopilot.update(car, cars, this.track, dt);
        if (racer !== player) this.helpRival(racer, autopilot.skill, player, dt);
      }
      car.update(autopilot?.controls ?? controls, this.track, dt);
      this.measure(racer, before);
      if (racer.lap > racer.lapTimes.length) {
        racer.lapTimes.push(this.time - racer.lapTimes.reduce((sum, time) => sum + time, 0));
      }
      if (racer.lap >= LAPS && racer.finishTime === null) racer.finishTime = this.time;
    }
    collideCars(cars);
  }

  /** Clasificación: primero quienes han llegado, por tiempo, y luego por distancia. */
  standings() {
    return [...this.racers].sort((a, b) => {
      if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
      if (a.finishTime !== null) return -1;
      if (b.finishTime !== null) return 1;
      return b.distance - a.distance;
    });
  }

  /** Cuenta vueltas y metros. Cruzar la meta hacia atrás resta la vuelta. */
  private measure(racer: Racer, indexBefore: number) {
    const n = this.track.points.length;
    const step = racer.car.trackIndex - indexBefore;
    if (step < -n / 2) racer.lap++;
    else if (step > n / 2) racer.lap--;
    const spacing = this.track.length / n;
    racer.distance = (racer.lap * n + racer.car.trackIndex) * spacing + racer.car.along;
  }

  /** Mantiene la carrera reñida y recoloca a los rivales atascados. */
  private helpRival(racer: Racer, skill: number, player: Racer, dt: number) {
    const lead = (racer.distance - player.distance) / 250;
    const ownPace = 1 - (1 - skill) * 0.7;
    racer.car.pace = ownPace - Math.min(Math.max(lead, -1), 1) * CATCH_UP;

    racer.stuck = racer.car.speed < 5 && this.time > 4 ? racer.stuck + dt : 0;
    if (racer.stuck > 2.5) {
      racer.car.placeOnTrack(this.track, racer.car.trackIndex);
      racer.stuck = 0;
    }
  }
}
