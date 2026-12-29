import type { Race, Racer } from '../game/race';
import type { Track } from '../world/track';

const WIDTH = 168;
const HEIGHT = 80;
const MARGIN = 7;

/** Mapa fijo del circuito, tumbado: +Z a la derecha y +X hacia arriba. */
export class Minimap {
  private ctx: CanvasRenderingContext2D;
  private path = new Path2D();
  private scale: number;
  private minX: number;
  private minZ: number;

  constructor(track: Track) {
    const canvas = document.getElementById('minimap') as HTMLCanvasElement;
    const density = Math.min(devicePixelRatio, 2);
    canvas.width = WIDTH * density;
    canvas.height = HEIGHT * density;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.scale(density, density);

    const xs = track.points.map((p) => p.x);
    const zs = track.points.map((p) => p.z);
    this.minX = Math.min(...xs);
    this.minZ = Math.min(...zs);
    this.scale = Math.min(
      (WIDTH - MARGIN * 2) / (Math.max(...zs) - this.minZ),
      (HEIGHT - MARGIN * 2) / (Math.max(...xs) - this.minX),
    );
    for (const p of track.points) this.path.lineTo(...this.place(p.x, p.z));
    this.path.closePath();
  }

  draw(race: Race, player: Racer) {
    const { ctx } = this;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0009';
    ctx.lineWidth = 6;
    ctx.stroke(this.path);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.stroke(this.path);

    for (const racer of race.racers) {
      if (racer !== player) this.dot(racer, 3, '#e2342a');
    }
    this.dot(player, 5, '#ffc400'); // el jugador, encima de todos
  }

  private dot({ car }: Racer, radius: number, color: string) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(...this.place(car.x, car.z), radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1a1420';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
  }

  private place(x: number, z: number): [number, number] {
    return [MARGIN + (z - this.minZ) * this.scale, HEIGHT - MARGIN - (x - this.minX) * this.scale];
  }
}
