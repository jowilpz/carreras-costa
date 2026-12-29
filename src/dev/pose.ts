import { measure, type MeasureScene } from './measure';

/** Ayudas de consola para comparar imágenes y tiempos siempre desde los mismos puntos. */
export function createDevTools(scene: MeasureScene) {
  const { renderer, race, player, track, models, chase, follow, draw } = scene;

  /** Congela el juego con los coches en un punto de la pista. */
  function view(index: number, offset = 0, speed = 60) {
    renderer.setAnimationLoop(null);
    document.body.dataset.screen = 'race';
    race.racers.forEach((racer, k) => {
      const own = racer === player;
      const place = (index + (own ? 0 : 4 + k * 4)) % track.points.length;
      racer.car.placeOnTrack(track, place, own ? offset : k % 2 ? 3 : -3);
      racer.car.speed = speed;
      models.get(racer)!.root.visible = true;
      models.get(racer)!.update(racer.car, 1 / 60);
    });
    chase.snapTo(player.car);
    for (let k = 0; k < 60; k++) chase.update(player.car, 1 / 30);
    follow();
    draw();
    draw();
  }

  return { view, measure: () => measure(scene) };
}
