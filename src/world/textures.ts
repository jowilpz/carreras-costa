import * as THREE from 'three';

type Draw = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

function canvasTexture(width: number, height: number, draw: Draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

export function kerbTexture() {
  return canvasTexture(16, 64, (ctx, w, h) => {
    ctx.fillStyle = '#c8261d';
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = '#eee8dd';
    ctx.fillRect(0, h / 2, w, h / 2);
  });
}

export function checkerTexture() {
  return canvasTexture(256, 32, (ctx, w, h) => {
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 2; y++) {
        ctx.fillStyle = (x + y) % 2 ? '#111' : '#f2f2f2';
        ctx.fillRect((x * w) / 16, (y * h) / 2, w / 16, h / 2);
      }
    }
  });
}

/** Señal de curva: dos flechas rojas sobre blanco. */
export function arrowTexture(toRight: boolean) {
  return canvasTexture(128, 96, (ctx, w, h) => {
    ctx.fillStyle = '#f3eee4';
    ctx.fillRect(0, 0, w, h);
    if (!toRight) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.strokeStyle = '#c4231b';
    ctx.lineWidth = 18;
    for (const x of [28, 72]) {
      ctx.beginPath();
      ctx.moveTo(x, 14);
      ctx.lineTo(x + 30, h / 2);
      ctx.lineTo(x, h - 14);
      ctx.stroke();
    }
  });
}

/** Hoja de palmera con fondo transparente. */
export function frondTexture() {
  return canvasTexture(128, 256, (ctx, w, h) => {
    ctx.lineCap = 'round';
    for (let y = 6; y < h - 4; y += 5) {
      const t = 1 - y / h; // 0 en el tronco, 1 en la punta
      const reach = w * 0.48 * Math.sin(Math.PI * (0.12 + 0.86 * t)) ** 0.7;
      ctx.strokeStyle = `hsl(${72 + t * 14} ${38 + (y % 3) * 6}% ${27 + (y % 4) * 4}%)`;
      ctx.lineWidth = 3.6;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(w / 2, y);
        ctx.lineTo(w / 2 + side * reach, Math.max(y - 24, 2));
        ctx.stroke();
      }
    }
    ctx.strokeStyle = '#8f8a4a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w / 2, h);
    ctx.lineTo(w / 2, 6);
    ctx.stroke();
  });
}
