import type { Race, Racer } from '../game/race';
import { formatTime } from './hud';

let shown = '';

/** Tabla de resultados. Se completa sola a medida que llegan los rivales. */
export function updateResults(race: Race, player: Racer) {
  const standings = race.standings();
  const state = standings.map((racer) => `${racer.name}${racer.finishTime}`).join();
  if (state === shown) return;
  shown = state;

  const place = standings.indexOf(player) + 1;
  document.getElementById('results-title')!.textContent = place === 1 ? '¡Has ganado!' : `Has quedado ${place}º`;
  document.getElementById('results-rows')!.innerHTML = standings
    .map((racer, i) => {
      const time = racer.finishTime === null ? 'En pista' : formatTime(racer.finishTime);
      const best = racer.lapTimes.length ? formatTime(Math.min(...racer.lapTimes)) : '–';
      return `<tr class="${racer === player ? 'you' : ''}"><td>${i + 1}</td><td>${racer.name}</td>
        <td>${racer.car.config.name}</td><td>${time}</td><td>${best}</td></tr>`;
    })
    .join('');
}
