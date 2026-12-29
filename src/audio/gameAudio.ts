import { LAPS } from '../config/race';
import type { CarPhysics } from '../game/carPhysics';
import type { Race, Racer } from '../game/race';
import { Engine } from './engine';
import { Mixer } from './mixer';
import { recordMusic } from './music';
import { oneShots } from './oneShots';
import { RoadSounds } from './roadSounds';

const HEARING = 70; // m a los que se deja de oír a un rival
const SPEED_OF_SOUND = 343; // m/s

/** Todo el sonido del juego. No hace nada hasta la primera pulsación: los navegadores lo exigen. */
export class GameAudio {
  mixer: Mixer | null = null;
  private road!: RoadSounds;
  private engines = new Map<Racer, { car: CarPhysics; engine: Engine }>();
  private volumes: [number, number] = [1, 1];
  // Lo último que se anunció, para no repetirlo
  private countdown = 0;
  private lap = 0;
  private finished = false;

  constructor() {
    for (const type of ['click', 'pointerup', 'keydown']) addEventListener(type, () => this.wake(), true);
    addEventListener('click', (event) => {
      if (this.mixer && (event.target as Element).closest('button, input')) oneShots.click(this.mixer);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.mixer?.context.suspend();
      else this.wake();
    });
  }

  setVolumes(effects: number, music: number) {
    this.volumes = [effects, music];
    this.mixer?.setVolumes(effects, music);
  }

  update(race: Race, player: Racer, screen: string, tunnel: boolean, braking: boolean) {
    const { mixer } = this;
    if (!mixer) return;
    const racing = screen === 'race' || screen === 'results';
    mixer.update(racing, tunnel);
    if (!racing) return;

    for (const racer of race.racers) this.updateEngine(mixer, racer, player, braking);
    this.road.update(player.car);
    this.announce(mixer, race, player);
  }

  /** Crea el audio la primera vez y lo reanuda si el sistema lo ha parado (una llamada, por ejemplo). */
  private wake() {
    if (this.mixer) {
      if (this.mixer.context.state !== 'running') this.mixer.context.resume().catch(() => {});
      return;
    }
    const mixer = new Mixer();
    this.mixer = mixer;
    this.road = new RoadSounds(mixer);
    mixer.setVolumes(...this.volumes);
    mixer.context.resume().catch(() => {});
    recordMusic().then((buffer) => {
      const song = new AudioBufferSourceNode(mixer.context, { buffer, loop: true });
      song.connect(mixer.music);
      song.start();
    });
  }

  private updateEngine(mixer: Mixer, racer: Racer, player: Racer, braking: boolean) {
    const { car } = racer;
    let entry = this.engines.get(racer);
    if (entry?.car !== car) {
      entry?.engine.stop(); // el jugador ha cambiado de coche
      entry = { car, engine: new Engine(mixer.context, mixer.effects, car.config.body) };
      this.engines.set(racer, entry);
    }
    if (racer === player) return entry.engine.update(car, braking ? 0.2 : 1, 0.62);

    // Rivales: más flojos con la distancia, por su lado, y con efecto Doppler al cruzarse
    const own = player.car;
    const dx = car.x - own.x;
    const dz = car.z - own.z;
    const distance = Math.max(Math.hypot(dx, dz), 1);
    const near = Math.max(1 - distance / HEARING, 0) ** 2;
    const pan = (-Math.cos(own.heading) * dx + Math.sin(own.heading) * dz) / Math.max(distance, 8);
    const away =
      ((Math.sin(car.course) * car.speed - Math.sin(own.course) * own.speed) * dx +
        (Math.cos(car.course) * car.speed - Math.cos(own.course) * own.speed) * dz) /
      distance;
    entry.engine.update(car, 0.8, 0.38 * near, pan * 0.8, SPEED_OF_SOUND / (SPEED_OF_SOUND + away));
  }

  /** Cuenta atrás, vueltas y meta. */
  private announce(mixer: Mixer, race: Race, player: Racer) {
    const countdown = Math.max(Math.ceil(-race.time), 0);
    if (countdown > this.countdown) this.lap = 0; // carrera nueva
    if (countdown > 0 && countdown !== this.countdown) oneShots.countdown(mixer);
    if (countdown === 0 && this.countdown === 1) oneShots.go(mixer);
    this.countdown = countdown;

    const finished = player.finishTime !== null;
    if (finished && !this.finished) (race.standings()[0] === player ? oneShots.win : oneShots.finish)(mixer);
    else if (!finished && player.lap > this.lap) (player.lap === LAPS - 1 ? oneShots.lastLap : oneShots.lap)(mixer);
    this.lap = Math.max(this.lap, player.lap);
    this.finished = finished;
  }
}
