import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

/** Hacia el sol: bajo y sobre el mar, un poco a la derecha de la recta de meta. */
export const sunDirection = new THREE.Vector3(-0.62, 0.24, 0.7).normalize();

const SUN_IN_PHOTO = 0.5996; // posición horizontal del sol en la foto, de 0 a 1

/** Cielo de atardecer: una foto HDRI proyectada en una esfera. */
export async function createSky() {
  const photo = await new HDRLoader().loadAsync(`${import.meta.env.BASE_URL}sky/sunset.hdr`);
  photo.wrapS = THREE.RepeatWrapping;

  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { photo: { value: photo }, sun: { value: sunDirection }, level: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D photo;
      uniform vec3 sun;
      uniform float level;
      varying vec3 vDirection;
      void main() {
        vec3 d = normalize(vDirection);
        float around = atan(d.z, d.x) - atan(sun.z, sun.x);
        around -= 6.2831853 * floor(around / 6.2831853 + 0.5);
        float height = asin(clamp(d.y, -1.0, 1.0));

        // En la foto el sol está a 6 grados; aquí, a 14. Se estira solo esa parte del cielo
        float lift = smoothstep(0.0, 0.25, height) * (1.0 - smoothstep(0.25, 1.1, height));
        float source = max(height, 0.0) - 0.14 * lift * exp(-around * around * 1.6);
        vec3 color = texture2D(photo, vec2(around / 6.2831853 + ${SUN_IN_PHOTO}, source / 3.1415927 + 0.5)).rgb;

        color = min(color, vec3(8.0, 5.6, 3.4)); // el disco real deslumbraría en los reflejos
        color += vec3(26.0, 17.0, 8.0) * smoothstep(0.99955, 0.99975, dot(d, sun));
        // Bajo el horizonte, el tono del suelo: solo se nota en los reflejos
        color = mix(color, vec3(0.42, 0.33, 0.25), smoothstep(0.0, -0.12, d.y));
        // Más dorado cerca del horizonte
        color *= mix(vec3(1.0, 0.68, 0.46), vec3(0.72, 0.8, 1.0), smoothstep(0.0, 0.5, d.y));
        gl_FragColor = vec4(color * level, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 32), material);
  sky.renderOrder = 1; // después de lo opaco: solo se pinta donde se ve
  return { sky, level: material.uniforms.level as { value: number } };
}
