import * as THREE from 'three';

export interface ParticleKind {
  /** Color en luz lineal; por encima de 1 brilla. */
  color: [number, number, number];
  /** Segundos que dura. */
  life: number;
  /** Tamaño en metros al nacer y al morir. */
  size: [number, number];
  opacity: number;
  /** m/s² hacia abajo; negativo sube. */
  gravity: number;
  /** Cuánto se frena con el aire. */
  drag: number;
  /** true: suma luz (chispas, fuego); false: tapa lo de detrás (humo, polvo). */
  glow: boolean;
}

const MAX = 600;

interface Particle {
  kind: ParticleKind;
  age: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  seed: number;
}

/** Todas las partículas del juego en una sola llamada de dibujo. */
export class Particles {
  readonly points: THREE.Points;
  private alive: Particle[] = [];
  private position = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private color = new THREE.BufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private shape = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private viewHeight = { value: 1 };

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('tint', this.color);
    geometry.setAttribute('shape', this.shape);
    const material = new THREE.ShaderMaterial({
      uniforms: { viewHeight: this.viewHeight },
      transparent: true,
      depthWrite: false,
      // Con alfa premultiplicado, el mismo dibujo sirve para tapar (humo) y para sumar luz (chispas)
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute vec4 tint;
        attribute vec3 shape; // tamaño, brillo, semilla
        uniform float viewHeight;
        varying vec4 vTint;
        varying vec2 vShape;
        void main() {
          vTint = tint;
          vShape = shape.yz;
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = min(shape.x * projectionMatrix[1][1] * viewHeight * 0.5 / -view.z, viewHeight * 0.45);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vTint;
        varying vec2 vShape;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float edge = 1.0 - length(p);
          if (edge <= 0.0) discard;
          // Borde irregular distinto en cada bocanada
          float angle = atan(p.y, p.x);
          float ragged = edge + 0.07 * (1.0 - vShape.x) * sin(angle * 3.0 + vShape.y) * sin(angle * 5.0 - vShape.y * 2.0);
          float alpha = vTint.a * smoothstep(0.0, 1.0, ragged);
          gl_FragColor = vec4(vTint.rgb * alpha, alpha * (1.0 - vShape.x));
          vec3 light = gl_FragColor.rgb;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          if (light.r + light.g + light.b <= 0.0) gl_FragColor.rgb = vec3(0.0);
        }`,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  emit(kind: ParticleKind, x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    if (this.alive.length >= MAX) this.alive.shift();
    this.alive.push({ kind, age: 0, x, y, z, vx, vy, vz, seed: Math.random() * 6.28 });
  }

  clear() {
    this.alive.length = 0;
  }

  /** `viewHeight` es el alto de la imagen en píxeles, para calcular el tamaño de cada punto. */
  update(dt: number, viewHeight: number) {
    this.viewHeight.value = viewHeight;
    this.alive = this.alive.filter((p) => (p.age += dt) < p.kind.life);
    this.alive.forEach((p, i) => {
      const { kind } = p;
      const slow = Math.exp(-kind.drag * dt);
      p.vx *= slow;
      p.vz *= slow;
      p.vy = p.vy * slow - kind.gravity * dt;
      if (p.age > dt) {
        // Recién lanzada se queda donde nace: el coche ya se ha movido este fotograma
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }
      const t = p.age / kind.life;
      const fade = Math.min(t * 8, 1) * (1 - t);
      this.position.setXYZ(i, p.x, p.y, p.z);
      this.color.setXYZW(i, ...kind.color, kind.opacity * fade);
      this.shape.setXYZ(i, THREE.MathUtils.lerp(kind.size[0], kind.size[1], Math.sqrt(t)) * (0.7 + p.seed * 0.1), kind.glow ? 1 : 0, p.seed);
    });
    this.position.needsUpdate = this.color.needsUpdate = this.shape.needsUpdate = true;
    this.points.geometry.setDrawRange(0, this.alive.length);
  }
}
