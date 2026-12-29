import type { Controls } from './carPhysics';

const element = (id: string) => document.getElementById(id)!;

/** Une teclado y pantalla táctil en unos mismos controles. */
export class Input {
  readonly controls: Controls = { steer: 0, brake: false, nitro: false, throttle: 1 };
  /** Solo durante la carrera; en los menús el teclado mueve los botones. */
  enabled = false;
  onReset = () => {};
  onPause = () => {};

  private keys = new Set<string>();
  private touches = new Map<number, { x: number; y: number }>();
  private buttons = {
    left: element('btn-left'),
    right: element('btn-right'),
    brake: element('btn-brake'),
    nitro: element('btn-nitro'),
  };

  constructor() {
    if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

    addEventListener('keydown', (event) => {
      if (/^(Escape|KeyP)$/.test(event.code) && !event.repeat) this.onPause();
      if (!this.enabled) return;
      if (/^(Arrow|Space)/.test(event.code)) event.preventDefault();
      if (event.code === 'KeyR' && !event.repeat) this.onReset();
      this.keys.add(event.code);
    });
    addEventListener('keyup', (event) => this.keys.delete(event.code));

    const area = element('controls');
    const track = (event: PointerEvent) => this.touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    area.addEventListener('pointerdown', track);
    area.addEventListener('pointermove', (event) => {
      if (this.touches.has(event.pointerId)) track(event);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      addEventListener(type, (event) => this.touches.delete(event.pointerId));
    }
    area.addEventListener('contextmenu', (event) => event.preventDefault());

    // Al salir de la página nada debe quedarse pulsado
    addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => this.releaseAll());
  }

  update() {
    if (!this.enabled) this.releaseAll();
    const pressed = (...codes: string[]) => codes.some((code) => this.keys.has(code));
    let left = pressed('ArrowLeft', 'KeyA');
    let right = pressed('ArrowRight', 'KeyD');
    let brake = pressed('Space', 'ArrowDown', 'KeyS');
    let nitro = pressed('ShiftLeft', 'ShiftRight', 'KeyN');

    // Cada mitad de la pantalla se reparte entre sus dos botones: no hace falta acertar
    // justo en el dibujo y se puede deslizar el pulgar de uno a otro.
    for (const { x } of this.touches.values()) {
      if (x < innerWidth / 2) {
        if (x < middle(this.buttons.left, this.buttons.right)) left = true;
        else right = true;
      } else if (x < middle(this.buttons.brake, this.buttons.nitro)) brake = true;
      else nitro = true;
    }

    this.controls.steer = Number(right) - Number(left);
    this.controls.brake = brake;
    this.controls.nitro = nitro;
    this.buttons.left.classList.toggle('active', left);
    this.buttons.right.classList.toggle('active', right);
    this.buttons.brake.classList.toggle('active', brake);
    this.buttons.nitro.classList.toggle('active', nitro);
  }

  private releaseAll() {
    this.keys.clear();
    this.touches.clear();
  }
}

/** Frontera entre dos botones vecinos. */
function middle(a: HTMLElement, b: HTMLElement) {
  return (a.getBoundingClientRect().right + b.getBoundingClientRect().left) / 2;
}
