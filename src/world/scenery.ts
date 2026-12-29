import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { createSky, sunDirection } from './sky';

const DAYLIGHT = 0.62; // luz del cielo al aire libre

export async function createScenery(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const { sky, level } = await createSky();

  // El cielo también ilumina la escena y se refleja en la pintura
  const skyScene = new THREE.Scene();
  skyScene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(skyScene, 0, 1, 3000).texture;
  scene.environmentIntensity = DAYLIGHT;
  pmrem.dispose();
  level.value = 0.34; // a la vista, más oscuro que la luz que da: así se aprecian los colores

  scene.add(sky);
  scene.fog = new THREE.Fog(new THREE.Color(0.4, 0.25, 0.155), 180, 1450);

  // Dos cascadas de sombra: una nítida cerca de la cámara y otra más amplia detrás
  const sun = new SunLight('#ff9a52', 6.5);
  sun.position.copy(sunDirection);
  sun.shadow.radius = 1.6;
  sun.shadow.normalBias = 0.05;
  scene.add(sun);

  return {
    sun,
    /** `reach` es hasta dónde llegan las sombras, en metros. */
    setShadows(on: boolean, size: number, reach: number) {
      sun.shadow.camera.far = reach;
      sun.castShadow = on;
      if (sun.shadow.mapSize.x === size) return;
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose(); // se vuelve a crear con el tamaño nuevo
      sun.shadow.map = null;
    },
    /** Mantiene el cielo alrededor del coche. `tunnel` va de 0 a 1. */
    follow(target: THREE.Vector3, tunnel: number) {
      scene.environmentIntensity = THREE.MathUtils.lerp(DAYLIGHT, 0.35, tunnel);
      sky.position.copy(target);
    },
  };
}
