import * as THREE from 'three';
import type { CarConfig } from '../config/cars';
import { damp, type CarPhysics } from '../game/carPhysics';
import { contactShadow } from './contactShadow';
import { assembleCar } from './assemble';
import { hypercar } from './hypercar';
import { muscle } from './muscle';
import { rally } from './rally';
import { suv } from './suv';

const designs = { suv, hypercar, muscle, rally };

interface Wheel {
  pivot: THREE.Object3D; // gira con el volante
  spinner: THREE.Object3D; // rueda al avanzar
  front: boolean;
}

/** Aspecto del coche: carrocería, ruedas e inclinación. */
export class CarModel {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private wheels: Wheel[] = [];
  private wheelRadius = 0.4;
  private spin = 0;
  private roll = 0;
  private pitch = 0;

  /** `simple` carga la versión ligera, para los rivales. */
  static async load(config: CarConfig, simple: boolean) {
    const model = new CarModel();
    model.root.add(contactShadow(config.length));
    if (config.model) {
      try {
        await model.useGlb(config.model, config.length);
        return model;
      } catch (error) {
        console.warn(`No se pudo cargar ${config.model}; se usa el coche creado por código.`, error);
      }
    }
    const { body, wheels, wheelRadius } = assembleCar(designs[config.body], config.color, simple);
    model.body.add(body);
    model.wheels = wheels;
    model.wheelRadius = wheelRadius;
    model.root.add(model.body, ...wheels.map((w) => w.pivot));
    return model;
  }

  /** El morro del GLB debe mirar a +Z. Giran las piezas cuyo nombre contenga "wheel" o "rueda". */
  private async useGlb(path: string, length: number) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { scene } = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + path);

    // Ajusta el tamaño, lo centra y lo apoya en el suelo
    const box = new THREE.Box3().setFromObject(scene);
    const scale = length / (box.max.z - box.min.z);
    const center = box.getCenter(new THREE.Vector3());
    scene.scale.multiplyScalar(scale);
    scene.position.sub(center.setY(box.min.y).multiplyScalar(scale));

    const found: THREE.Object3D[] = [];
    const isWheel = (o: THREE.Object3D) => /wheel|rueda/i.test(o.name);
    scene.traverse((object) => {
      if ((object as THREE.Mesh).isMesh) object.castShadow = true;
      let parent = object.parent;
      while (parent && !isWheel(parent)) parent = parent.parent;
      if (isWheel(object) && !parent) found.push(object);
    });

    this.body.add(scene);
    this.root.add(this.body);
    this.root.updateMatrixWorld(true);
    for (const object of found) {
      const bounds = new THREE.Box3().setFromObject(object);
      const size = bounds.getSize(new THREE.Vector3());
      if (size.y > 1.2) continue; // agrupa varias ruedas: no se puede girar por separado
      const pivot = new THREE.Group();
      const spinner = new THREE.Group();
      bounds.getCenter(pivot.position);
      pivot.add(spinner);
      this.root.add(pivot);
      pivot.updateMatrixWorld(true);
      spinner.attach(object);
      this.wheelRadius = size.y / 2;
      this.wheels.push({ pivot, spinner, front: pivot.position.z > 0 });
    }
  }

  update(car: CarPhysics, dt: number) {
    this.root.position.set(car.x, car.y + 0.03, car.z);
    this.root.rotation.set(-Math.atan(car.slope), car.heading, 0, 'YXZ');

    // La carrocería se balancea en curva y cabecea al acelerar o frenar
    const cornering = (car.steer + car.driftSide * 0.6) * Math.min(car.speed / 30, 1);
    this.roll = damp(this.roll, cornering * 0.035, 7, dt);
    this.pitch = damp(this.pitch, THREE.MathUtils.clamp(-car.accel * 0.0014, -0.03, 0.045), 7, dt);
    this.body.rotation.set(this.pitch, 0, this.roll);

    this.spin = (this.spin + (car.speed * dt) / this.wheelRadius) % (Math.PI * 2);
    // Al derrapar, las ruedas delanteras apuntan hacia donde avanza el coche
    const steerAngle = car.driftSide ? -car.slip * 0.8 : -car.steer * 0.4 * (1 - 0.6 * (car.speed / car.topSpeed));
    for (const wheel of this.wheels) {
      wheel.spinner.rotation.x = this.spin;
      if (wheel.front) wheel.pivot.rotation.y = steerAngle;
    }
  }
}
