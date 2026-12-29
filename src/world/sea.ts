import * as THREE from 'three';
import { waterNormalMap } from './surfaces';

export const seaTime = { value: 0 };

/** Mar: dos capas de olas que se cruzan. Refleja el cielo y el brillo del sol. */
export function createSea() {
  const material = new THREE.MeshStandardMaterial({ color: '#0b3d4c', roughness: 0.12, metalness: 0 });
  const waves = { value: waterNormalMap() };

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { waves, seaTime });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D waves;\nuniform float seaTime;\nvarying vec2 vGround;')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
        vec2 small = texture2D(waves, vGround / 17.0 + seaTime * vec2(0.021, 0.013)).xy - 0.5;
        vec2 large = texture2D(waves, vGround.yx / 61.0 - seaTime * vec2(0.009, 0.006)).xy - 0.5;
        // A lo lejos las olas se aplanan: evita el parpadeo en el horizonte
        float calm = 1.0 / (1.0 + length(vViewPosition) / 260.0);
        vec2 slope = (small * 0.5 + large * 0.8) * calm;
        normal = normalize((viewMatrix * vec4(slope.x, 1.0, slope.y, 0.0)).xyz);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.12, 0.3, smoothstep(60.0, 900.0, length(vViewPosition)));',
      );
  };

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), material);
  sea.name = 'mar';
  sea.receiveShadow = true;
  return sea;
}
