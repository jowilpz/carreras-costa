import * as THREE from 'three';
import { damp } from '../game/carPhysics';
import { sunDirection } from '../world/sky';

const DISTANCE = 1400; // m a los que se coloca la sonda del sol

/** Piezas del halo: sitio en la línea del sol al centro (0 = sol, 1 = centro), tamaño, color y forma. */
const pieces: { along: number; size: number; color: [number, number, number]; shape: number }[] = [
  { along: 0, size: 0.95, color: [0.5, 0.27, 0.1], shape: 0 }, // resplandor
  { along: 0, size: 0.42, color: [0.7, 0.5, 0.28], shape: 1 }, // estrella
  { along: 0.55, size: 0.07, color: [0.12, 0.09, 0.03], shape: 2 }, // destellos
  { along: 0.8, size: 0.035, color: [0.18, 0.12, 0.05], shape: 2 },
  { along: 1.3, size: 0.12, color: [0.03, 0.07, 0.07], shape: 2 },
  { along: 1.62, size: 0.055, color: [0.09, 0.06, 0.1], shape: 2 },
  { along: 2, size: 0.26, color: [0.07, 0.045, 0.02], shape: 3 }, // anillo
];

/**
 * Halo solar con destellos. Una sonda invisible en el lugar del sol pregunta a la GPU si se ve
 * algún píxel suyo: si un objeto la tapa, el halo se apaga poco a poco.
 */
export class SunFlare {
  readonly group = new THREE.Group();
  private probe: THREE.Mesh;
  private uniforms = { strength: { value: 0 }, sun: { value: sunDirection }, aspect: { value: 1 } };
  private query: WebGLQuery | null = null;
  private waiting = false;
  private asked = false;
  private seen = false;

  constructor(private gl: WebGL2RenderingContext) {
    this.probe = new THREE.Mesh(
      new THREE.CircleGeometry(DISTANCE * 0.009, 12),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true, fog: false }),
    );
    this.probe.renderOrder = 4;
    this.probe.onBeforeRender = () => {
      if (this.waiting) return;
      this.query ??= gl.createQuery();
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, this.query!);
      this.asked = true;
    };
    this.probe.onAfterRender = () => {
      if (!this.asked) return;
      gl.endQuery(gl.ANY_SAMPLES_PASSED);
      this.asked = false;
      this.waiting = true;
    };
    this.group.add(this.probe, this.createHalo());
  }

  update(camera: THREE.PerspectiveCamera, dt: number) {
    const { gl } = this;
    if (this.waiting && gl.getQueryParameter(this.query!, gl.QUERY_RESULT_AVAILABLE)) {
      this.seen = Boolean(gl.getQueryParameter(this.query!, gl.QUERY_RESULT));
      this.waiting = false;
    }
    this.probe.position.copy(camera.position).addScaledVector(sunDirection, DISTANCE);
    this.probe.quaternion.copy(camera.quaternion);

    // Fuera de la pantalla no hay halo; cerca del borde se desvanece
    camera.updateMatrixWorld();
    const onScreen = this.probe.position.clone().project(camera);
    const inFront = camera.getWorldDirection(new THREE.Vector3()).dot(sunDirection) > 0;
    const edge = Math.max(Math.abs(onScreen.x), Math.abs(onScreen.y));
    const visible = inFront && this.seen ? 1 - THREE.MathUtils.smoothstep(edge, 0.85, 1.02) : 0;
    this.uniforms.strength.value = damp(this.uniforms.strength.value, visible, 14, dt);
    this.uniforms.aspect.value = camera.aspect;
  }

  private createHalo() {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    const data = { position: [] as number[], piece: [] as number[], tint: [] as number[] };
    for (const { along, size, color, shape } of pieces) {
      for (const [x, y] of corners) {
        data.position.push(x, y, 0);
        data.piece.push(along, size, shape);
        data.tint.push(...color);
      }
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, values] of Object.entries(data)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));

    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 piece; // sitio, tamaño, forma
        attribute vec3 tint;
        uniform vec3 sun;
        uniform float aspect;
        uniform float strength;
        varying vec2 vPoint;
        varying vec3 vTint;
        varying float vShape;
        void main() {
          vec4 center = projectionMatrix * vec4(mat3(viewMatrix) * sun, 0.0);
          vec2 at = center.xy / center.w * (1.0 - piece.x);
          vPoint = position.xy;
          vShape = piece.z;
          vTint = tint * strength;
          gl_Position = vec4(at + position.xy * piece.y * vec2(1.0 / aspect, 1.0), 0.0, 1.0);
          if (center.w <= 0.0 || strength < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vPoint;
        varying vec3 vTint;
        varying float vShape;
        void main() {
          float r = length(vPoint);
          float light;
          if (vShape < 0.5) {
            light = pow(max(1.0 - r, 0.0), 2.6);
          } else if (vShape < 1.5) {
            float angle = atan(vPoint.y, vPoint.x);
            float rays = pow(abs(cos(angle * 3.0)), 24.0) + 0.6 * pow(abs(cos(angle * 4.0 + 0.7)), 40.0);
            light = pow(max(1.0 - r, 0.0), 2.0) * rays;
          } else if (vShape < 2.5) {
            light = smoothstep(1.0, 0.9, r) * (0.45 + 0.55 * r * r);
          } else {
            light = smoothstep(0.1, 0.0, abs(r - 0.85));
          }
          gl_FragColor = vec4(vTint * light, 1.0);
          #ifdef TONE_MAPPING
            gl_FragColor.rgb *= 0.07; // sin posprocesado se suma a la imagen ya ajustada: hace falta menos
          #endif
          #include <colorspace_fragment>
        }`,
    });
    const halo = new THREE.Mesh(geometry, material);
    halo.frustumCulled = false;
    halo.renderOrder = 5;
    return halo;
  }
}
