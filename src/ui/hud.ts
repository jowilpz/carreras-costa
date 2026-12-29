import { LAPS } from '../config/race';
import { gearbox } from '../game/gearbox';
import type { Race, Racer } from '../game/race';

const element = (id: string) => document.getElementById(id)!;
const speedValue = element('speed-value');
const gear = element('gear');
const rpmFill = element('rpm-fill');
const nitro = element('nitro');
const nitroFill = element('nitro-fill');
const position = element('position-value');
const total = element('position-total');
const lap = element('lap');
const raceTime = element('race-time');
const message = element('message');
const fps = element('fps');

/** Escribe solo si cambia, para no rehacer el diseño de la página en cada fotograma. */
function write(target: HTMLElement, text: string) {
  if (target.textContent !== text) target.textContent = text;
}

export function updateHud(race: Race, player: Racer) {
  const { car } = player;
  const engine = gearbox(car.speed, car.topSpeed);
  write(speedValue, String(Math.round(car.speed * 3.6)));
  write(gear, String(engine.gear));
  rpmFill.style.transform = `scaleX(${engine.rpm})`;
  rpmFill.classList.toggle('high', engine.rpm > 0.9);
  nitroFill.style.transform = `scaleX(${car.nitro})`;
  nitro.classList.toggle('on', car.nitroOn);

  write(position, String(race.standings().indexOf(player) + 1));
  write(total, `/${race.racers.length}`);
  write(lap, `Vuelta ${Math.min(Math.max(player.lap + 1, 1), LAPS)}/${LAPS}`);
  write(raceTime, formatTime(player.finishTime ?? Math.max(race.time, 0)));
  write(message, messageFor(race, player));
}

function messageFor(race: Race, player: Racer) {
  if (race.time < 0) return String(Math.ceil(-race.time));
  if (race.time < 1) return '¡YA!';
  if (player.finishTime !== null) return '¡Meta!';
  const lapTime = race.time - player.lapTimes.reduce((sum, time) => sum + time, 0);
  if (player.lap === LAPS - 1 && lapTime < 2) return 'Última vuelta';
  return '';
}

export function formatTime(seconds: number) {
  const tenths = Math.floor(seconds * 10); // sin redondear: evita un "0:60.0"
  return `${Math.floor(tenths / 600)}:${((tenths % 600) / 10).toFixed(1).padStart(4, '0')}`;
}

let frames = 0;
let since = performance.now();

export function countFps() {
  frames++;
  const now = performance.now();
  if (now - since < 500) return;
  write(fps, `${Math.round((frames * 1000) / (now - since))} FPS`);
  frames = 0;
  since = now;
}
