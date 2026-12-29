import * as THREE from 'three';
import { sunDirection } from '../world/sky';

const glsl = (v: THREE.Vector3) => `vec3(${v.toArray().map((n) => n.toFixed(4)).join(', ')})`;

function replace(chunk: 'tonemapping_pars_fragment' | 'fog_vertex' | 'fog_pars_vertex' | 'fog_pars_fragment' | 'fog_fragment', from: string, to: string) {
  if (!THREE.ShaderChunk[chunk].includes(from)) throw new Error(`Three.js ha cambiado el fragmento ${chunk}`);
  THREE.ShaderChunk[chunk] = THREE.ShaderChunk[chunk].replace(from, to);
}

/**
 * Cambia dos fragmentos que comparten todos los materiales de Three.js.
 * Hay que llamarlo antes de crear ningún material.
 */
export function installShaderChunks() {
  // Color de cine: ACES, luces cálidas y sombras azuladas. Se activa con CustomToneMapping
  // y va dentro de cada material, así que no necesita una pasada extra.
  replace(
    'tonemapping_pars_fragment',
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    /* glsl */ `
    vec3 CustomToneMapping( vec3 color ) {
      color = ACESFilmicToneMapping( color );
      float light = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
      color = mix( vec3( light ), color, 1.12 );
      color *= mix( vec3( 0.9, 0.98, 1.13 ), vec3( 1.05, 1.0, 0.91 ), smoothstep( 0.0, 0.42, light ) );
      return saturate( color );
    }`,
  );

  // Niebla dorada hacia el sol y neutra hacia el otro lado, para que el horizonte encaje con el cielo
  replace('fog_pars_vertex', 'varying float vFogDepth;', 'varying float vFogDepth;\nvarying vec3 vFogDirection;');
  replace(
    'fog_vertex',
    'vFogDepth = - mvPosition.z;',
    'vFogDepth = - mvPosition.z;\nvFogDirection = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;',
  );
  replace('fog_pars_fragment', 'varying float vFogDepth;', 'varying float vFogDepth;\nvarying vec3 vFogDirection;');
  replace(
    'fog_fragment',
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
    /* glsl */ `
    float towardsSun = max( dot( normalize( vFogDirection ), ${glsl(sunDirection)} ), 0.0 );
    vec3 fogTint = mix( fogColor, fogColor * vec3( 3.4, 2.7, 1.7 ), towardsSun * towardsSun * towardsSun );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogTint, fogFactor );`,
  );
}
