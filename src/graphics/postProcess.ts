import * as THREE from 'three';
import type { SunLight } from 'three/addons/lights/SunLight.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { sunDirection } from '../world/sky';
import { atmosphereShader, blurShader, finalShader, screenVertex } from './postShaders';

export interface PostOptions {
  ao: boolean;
  /** Luz volumétrica real, calculada con el mapa de sombras. */
  rays: boolean;
  /** Muestras del motion blur; 0 lo apaga. */
  blurSamples: number;
}

/**
 * Efectos que se aplican sobre la imagen ya dibujada:
 * 1. La escena se dibuja en una textura, con su profundidad.
 * 2. A media resolución se calculan la oclusión ambiental (rojo) y la luz volumétrica (verde).
 * 3. La pasada final los junta, añade el motion blur y ajusta el color.
 */
export class PostProcess {
  private scene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  private half = this.createHalf();
  private halfBlurred = this.createHalf();
  private quad = new FullScreenQuad();
  private previousView = new THREE.Matrix4();
  private hasPrevious = false;
  private options: PostOptions = { ao: false, rays: false, blurSamples: 0 };

  private shared = {
    depthMap: { value: null as THREE.Texture | null },
    unproject: { value: new THREE.Matrix4() }, // de pantalla a mundo
    cameraPlace: { value: new THREE.Vector3() },
  };
  private atmosphere = new THREE.ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: atmosphereShader,
    uniforms: {
      ...this.shared,
      projection: { value: new THREE.Matrix4() },
      projectionInverse: { value: new THREE.Matrix4() },
      texel: { value: new THREE.Vector2() },
      sun: { value: sunDirection },
      shadowMap: { value: null as THREE.Texture | null },
      shadowMatrices: { value: [new THREE.Matrix4(), new THREE.Matrix4()] },
    },
  });
  private blur = new THREE.ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: blurShader,
    uniforms: { source: { value: this.half.texture }, depthMap: this.shared.depthMap, texel: { value: new THREE.Vector2() } },
  });
  private final = new THREE.ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: finalShader,
    uniforms: {
      ...this.shared,
      colorMap: { value: this.scene.texture },
      halfMap: { value: this.halfBlurred.texture },
      previousView: { value: this.previousView },
      blurAmount: { value: 0 },
      pixels: { value: new THREE.Vector2() },
      carInverse: { value: new THREE.Matrix4() },
      carSize: { value: new THREE.Vector3(1.3, 2.2, 2.6) },
    },
  });

  constructor(private sun: SunLight) {
    this.scene.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.shared.depthMap.value = this.scene.depthTexture;
    for (const material of [this.atmosphere, this.blur, this.final]) material.depthTest = material.depthWrite = false;
  }

  setOptions(options: PostOptions) {
    this.options = options;
    const { ao, rays, blurSamples } = options;
    this.atmosphere.defines = { ...(ao && { USE_AO: 1 }), ...(rays && { USE_RAYS: 1 }) };
    this.final.defines = { ...(ao && { USE_AO: 1 }), ...(rays && { USE_RAYS: 1 }), ...(blurSamples && { BLUR_SAMPLES: blurSamples }) };
    this.atmosphere.needsUpdate = this.final.needsUpdate = true;
  }

  setSize(width: number, height: number) {
    const [w, h] = [Math.ceil(width / 2), Math.ceil(height / 2)];
    this.scene.setSize(width, height);
    this.half.setSize(w, h);
    this.halfBlurred.setSize(w, h);
    this.atmosphere.uniforms.texel.value.set(1 / w, 1 / h);
    this.blur.uniforms.texel.value.set(1 / w, 1 / h);
    this.final.uniforms.pixels.value.set(width, height);
  }

  /** Olvida la cámara anterior: evita un borrón al cambiar de plano. */
  reset() {
    this.hasPrevious = false;
  }

  /** `car` es el coche del jugador, que debe quedar nítido. */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, car: THREE.Object3D, carLength: number, dt: number) {
    renderer.setRenderTarget(this.scene);
    renderer.render(scene, camera);

    const view = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.shared.unproject.value.copy(view).invert();
    this.shared.cameraPlace.value.copy(camera.position);
    if (this.options.ao || this.options.rays) this.renderHalf(renderer, camera);

    const u = this.final.uniforms;
    // Sin historia no hay movimiento. Se normaliza a 60 FPS para que no dependa del rendimiento
    if (!this.hasPrevious) this.previousView.copy(view);
    u.blurAmount.value = 0.85 * Math.min(1 / 60 / dt, 1);
    u.carInverse.value.copy(car.matrixWorld).invert();
    u.carSize.value.z = carLength / 2 + 0.15;
    renderer.setRenderTarget(null);
    this.quad.material = this.final;
    this.quad.render(renderer);
    this.previousView.copy(view);
    this.hasPrevious = true;
  }

  private renderHalf(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    const u = this.atmosphere.uniforms;
    u.projection.value.copy(camera.projectionMatrix);
    u.projectionInverse.value.copy(camera.projectionMatrixInverse);
    if (this.options.rays) {
      const { shadow } = this.sun;
      u.shadowMap.value = shadow.map?.depthTexture ?? null;
      u.shadowMatrices.value = [shadow.getMatrix(0), shadow.getMatrix(1)];
    }
    renderer.setRenderTarget(this.half);
    this.quad.material = this.atmosphere;
    this.quad.render(renderer);
    renderer.setRenderTarget(this.halfBlurred);
    this.quad.material = this.blur;
    this.quad.render(renderer);
  }

  private createHalf() {
    return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false });
  }
}
