import * as THREE from 'three';
import { DAMP, flatness, PUDDLE, PUDDLE_FULL, PUDDLE_SCALE, puddleTexture } from './puddles';
import { asphaltSurface } from './surfaces';

/** Valores que cambian mientras se juega. `reflections` lo rellena la pasada de reflejos. */
export const asphaltUniforms = {
  reflectionMap: { value: null as THREE.Texture | null },
  reflectionStrength: { value: 0 },
  /** De la calzada a la imagen reflejada. */
  reflectionMatrix: { value: new THREE.Matrix4() },
};

/** Asfalto con manchas grandes, zonas húmedas y charcos que reflejan. */
export function createAsphalt() {
  const material = new THREE.MeshStandardMaterial({ ...asphaltSurface(), roughness: 0.9, vertexColors: true });
  const puddleMap = { value: puddleTexture() };

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, asphaltUniforms, { puddleMap });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float flatRoad;\nvarying float vFlat;\nvarying vec2 vGround;\nuniform mat4 reflectionMatrix;\nvarying vec4 vReflection;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = flatRoad;\nvGround = position.xz;\nvReflection = reflectionMatrix * vec4(position, 1.0);');

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform sampler2D puddleMap;
        uniform sampler2D reflectionMap;
        uniform float reflectionStrength;
        varying vec4 vReflection;
        varying float vFlat;
        varying vec2 vGround;`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        #include <map_fragment>
        float water = texture2D(puddleMap, vGround * ${PUDDLE_SCALE.toFixed(6)}).r;
        float damp = smoothstep(${DAMP.toFixed(3)}, ${PUDDLE.toFixed(3)}, water) * vFlat;
        float puddle = smoothstep(${PUDDLE.toFixed(3)}, ${PUDDLE_FULL.toFixed(3)}, water) * vFlat;
        // Manchas de muchos metros, para que no se note que la textura se repite
        diffuseColor.rgb *= 0.78 + 0.44 * texture2D(puddleMap, vGround * 0.0021 + 0.3).r;
        diffuseColor.rgb *= 1.0 - 0.45 * damp - 0.3 * puddle;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.42, damp), 0.03, puddle);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, puddle));',
      )
      .replace(
        '#include <lights_fragment_maps>',
        /* glsl */ `
        #include <lights_fragment_maps>
        vec3 mirrored = texture2D(reflectionMap, vReflection.xy / vReflection.w).rgb;
        radiance *= 1.0 - 0.45 * puddle; // tan claro como se ve el cielo, no más
        radiance = mix(radiance, mirrored, puddle * reflectionStrength);`,
      );
  };
  return material;
}

/** Marca en cada vértice de la calzada si es llana. */
export function markFlatRoad(road: THREE.Mesh) {
  const position = road.geometry.attributes.position;
  const flat = Float32Array.from({ length: position.count }, (_, i) => flatness(position.getY(i)));
  road.geometry.setAttribute('flatRoad', new THREE.BufferAttribute(flat, 1));
  return road;
}
