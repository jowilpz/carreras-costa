import type * as THREE from 'three';
import type { CarModel } from '../cars/carModel';
import type { ChaseCamera } from '../game/chaseCamera';
import type { Race, Racer } from '../game/race';
import type { Track } from '../world/track';

export interface MeasureScene {
  renderer: THREE.WebGLRenderer;
  race: Race;
  player: Racer;
  track: Track;
  chase: ChaseCamera;
  models: Map<Racer, CarModel>;
  follow: () => void;
  draw: () => void;
}

/** Puntos del circuito donde se mide, como índice de la pista. */
const PLACES = { salida: 930, costa: 60, puente: 215, 'salida del túnel': 498 };

/**
 * Milisegundos por fotograma en cada punto, con los 6 coches a la vista y en marcha.
 * Dibuja tandas seguidas y espera a la GPU al final de cada una, así que no depende del límite
 * de FPS de la pantalla. Devuelve la mejor de varias tandas.
 */
export function measure({ renderer, race, player, track, chase, models, follow, draw }: MeasureScene, frames = 20, batches = 4) {
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  const n = track.points.length;
  const result: Record<string, number> = {};
  for (const [name, start] of Object.entries(PLACES)) {
    let best = Infinity;
    let begin = 0;
    for (let frame = 0; frame < frames * batches; frame++) {
      if (frame % frames === 0) begin = performance.now();
      race.racers.forEach((racer, i) => {
        const ahead = racer === player ? 0 : 3 + i * 3;
        racer.car.placeOnTrack(track, (start + (frame % 24) + ahead) % n, racer === player ? 0 : i % 2 ? 3 : -3);
        racer.car.speed = 70;
        models.get(racer)!.root.visible = true;
        models.get(racer)!.update(racer.car, 1 / 60);
      });
      chase.snapTo(player.car);
      for (let k = 0; k < (frame ? 1 : 60); k++) chase.update(player.car, 1 / 30);
      follow();
      draw();
      if (frame % frames === frames - 1) {
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        best = Math.min(best, (performance.now() - begin) / frames);
      }
    }
    result[name] = Number(best.toFixed(1));
  }
  return result;
}
