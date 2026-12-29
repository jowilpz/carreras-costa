import * as THREE from 'three';
import { seededRandom } from '../world/noise';
import { sunDirection } from '../world/sky';
import type { Track } from '../world/track';

interface Shaft {
  from: THREE.Vector3;
  to: THREE.Vector3;
  width: number;
  /** 1 = solo se ve mirando hacia el sol; 0 = se ve siempre. */
  facing: number;
}

/** Rayos de luz falsos para calidad media: tiras transparentes que suman luz. */
export function createLightShafts(track: Track, palmTops: THREE.Vector3[]) {
  const random = seededRandom(21);
  const shafts: Shaft[] = [];

  // Entre las palmeras: bajan desde la copa siguiendo la luz del sol hasta el suelo
  for (const top of palmTops) {
    for (let k = 0; k < 2; k++) {
      const from = top.clone().add(new THREE.Vector3((random() - 0.5) * 5, -random() * 2, (random() - 0.5) * 5));
      const length = 16 + random() * 8;
      shafts.push({ from, to: from.clone().addScaledVector(sunDirection, -length), width: 0.8 + random() * 1.6, facing: 1 });
    }
  }

  // En las bocas del túnel: entran inclinados desde el borde de la bóveda
  for (const [index, inward] of [[track.tunnel[0], 1], [track.tunnel[1], -1]]) {
    for (let k = 0; k < 9; k++) {
      const side = (k / 8 - 0.5) * 17;
      const height = 3 + 4.6 * Math.sqrt(1 - (side / 10.7) ** 2);
      const from = track.pointBeside(index, side);
      from.y += height;
      const to = track.pointBeside(index + inward * 5, side * 0.8 + 2);
      to.y += 0.2;
      shafts.push({ from, to, width: 1 + random() * 1.2, facing: 0 });
    }
  }

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const attribute = (values: number[], size: number) => new THREE.InstancedBufferAttribute(new Float32Array(values), size);
  geometry.setAttribute('from', attribute(shafts.flatMap((s) => s.from.toArray()), 3));
  geometry.setAttribute('to', attribute(shafts.flatMap((s) => s.to.toArray()), 3));
  geometry.setAttribute('look', attribute(shafts.flatMap((s) => [s.width, s.facing]), 2));

  const material = new THREE.ShaderMaterial({
    uniforms: { sun: { value: sunDirection } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 from;
      attribute vec3 to;
      attribute vec2 look; // ancho, si depende del sol
      uniform vec3 sun;
      varying vec2 vPoint;
      varying float vLight;
      void main() {
        vec3 point = mix(from, to, position.y);
        vec3 toCamera = cameraPosition - point;
        vec3 side = normalize(cross(to - from, toCamera)); // siempre de cara a la cámara
        point += side * position.x * look.x;
        vPoint = position.xy;
        float distance = length(toCamera);
        float facing = pow(max(dot(-toCamera / distance, sun), 0.0), 3.0);
        // Ni pegados a la cámara ni muy lejos
        vLight = mix(0.5, facing, look.y) * smoothstep(3.0, 14.0, distance) * (1.0 - smoothstep(70.0, 130.0, distance));
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);
        if (vLight < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vPoint;
      varying float vLight;
      void main() {
        float across = 1.0 - vPoint.x * vPoint.x;
        float along = smoothstep(0.0, 0.4, vPoint.y) * smoothstep(1.0, 0.35, vPoint.y);
        gl_FragColor = vec4(vec3(1.0, 0.6, 0.28) * across * across * along * vLight * 0.13, 1.0);
        #ifdef TONE_MAPPING
          gl_FragColor.rgb *= 0.25; // sin posprocesado se suma a la imagen ya ajustada: hace falta menos
        #endif
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}
