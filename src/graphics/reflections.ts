import * as THREE from 'three';
import { asphaltUniforms } from '../world/asphalt';
import { FLAT_ROAD } from '../world/puddles';

const SURFACE = FLAT_ROAD + 0.03; // altura del agua de los charcos

/** Reflejo plano para los charcos: dibuja la escena desde debajo del suelo, a media resolución. */
export class Reflections {
  private target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  private camera = new THREE.PerspectiveCamera();

  /** `hidden` son los objetos que no hace falta dibujar en el reflejo. */
  constructor(private hidden: THREE.Object3D[]) {
    asphaltUniforms.reflectionMap.value = this.target.texture;
  }

  setSize(width: number, height: number) {
    this.target.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }

  off() {
    asphaltUniforms.reflectionStrength.value = 0;
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, view: THREE.PerspectiveCamera) {
    this.placeCamera(view);
    const shown = this.hidden.filter((object) => object.visible);
    for (const object of shown) object.visible = false;
    renderer.shadowMap.autoUpdate = false; // aprovecha las sombras del fotograma anterior
    asphaltUniforms.reflectionStrength.value = 0;

    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, this.camera);
    renderer.setRenderTarget(null);

    asphaltUniforms.reflectionStrength.value = 1;
    renderer.shadowMap.autoUpdate = true;
    for (const object of shown) object.visible = true;
  }

  /** Cámara simétrica respecto al agua. Recorta todo lo que queda por debajo. */
  private placeCamera(view: THREE.PerspectiveCamera) {
    const { camera } = this;
    view.updateMatrixWorld();
    const forward = view.getWorldDirection(new THREE.Vector3());
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(view.quaternion);
    camera.position.copy(view.position).setY(2 * SURFACE - view.position.y);
    camera.up.set(-up.x, up.y, -up.z); // el reflejo invierte arriba y abajo
    camera.lookAt(camera.position.clone().add(forward.setY(-forward.y)));
    camera.updateMatrixWorld();
    camera.projectionMatrix.copy(view.projectionMatrix);

    // De la calzada a la imagen reflejada
    asphaltUniforms.reflectionMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse);

    // Plano de recorte oblicuo (Lengyel): el plano cercano pasa a ser la superficie del agua
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -SURFACE).applyMatrix4(camera.matrixWorldInverse);
    const clip = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = camera.projectionMatrix.elements;
    const corner = new THREE.Vector4((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(corner));
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + 1;
    e[14] = clip.w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
}
