const WARM_UP = 1.5; // s sin medir tras cada cambio, mientras se preparan los efectos
const WINDOW = 3; // s que dura cada medición

/** Mide los FPS durante la carrera y dice si conviene bajar la calidad. */
export class AutoQuality {
  private time = 0;
  private frames = 0;
  private fpsBeforeDrop = 0;
  private stopped = false;

  /** Empieza de cero: al cambiar los ajustes. */
  reset() {
    this.restartWindow();
    this.fpsBeforeDrop = 0;
    this.stopped = false;
  }

  restartWindow() {
    this.time = -WARM_UP;
    this.frames = 0;
  }

  /**
   * Devuelve 'lower' si no se llega al objetivo y 'undo' si la última bajada no sirvió de nada
   * (el límite está en otra parte: la pantalla, el modo de ahorro de batería…).
   */
  update(dt: number, target: number): 'lower' | 'undo' | null {
    if (this.stopped) return null;
    this.time += dt;
    if (this.time <= 0) return null;
    this.frames++;
    if (this.time < WINDOW) return null;

    const fps = this.frames / this.time;
    const helped = !this.fpsBeforeDrop || fps > this.fpsBeforeDrop * 1.08;
    this.restartWindow();
    if (!helped) {
      this.stopped = true;
      return 'undo';
    }
    this.fpsBeforeDrop = 0;
    if (fps >= target * 0.92) return null;
    this.fpsBeforeDrop = fps;
    return 'lower';
  }
}
