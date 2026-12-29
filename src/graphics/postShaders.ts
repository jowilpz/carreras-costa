export const screenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const common = /* glsl */ `
  varying vec2 vUv;
  uniform highp sampler2D depthMap;

  // Ruido distinto en cada píxel: cambia las bandas por un grano que luego se difumina
  float grain(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
  }`;

const worldPosition = /* glsl */ `
  uniform mat4 unproject;
  uniform vec3 cameraPlace;
  vec3 worldAt(vec2 uv, float depth) {
    vec4 p = unproject * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }`;

/** Rojo: oclusión ambiental (1 = sin sombra). Verde: luz volumétrica. */
export const atmosphereShader = /* glsl */ `
  ${common}
  ${worldPosition}
  uniform mat4 projection;
  uniform mat4 projectionInverse;
  uniform vec2 texel;
  uniform vec3 sun;

  #ifdef USE_AO
  vec3 viewAt(vec2 uv) {
    vec4 p = projectionInverse * vec4(vec3(uv, texture2D(depthMap, uv).r) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }

  float ambientOcclusion(float noise) {
    vec3 p = viewAt(vUv);
    if (-p.z > 70.0) return 1.0;
    // Normal a partir de los vecinos más parecidos, para no fallar en los bordes
    vec3 left = p - viewAt(vUv - vec2(texel.x, 0.0));
    vec3 right = viewAt(vUv + vec2(texel.x, 0.0)) - p;
    vec3 down = p - viewAt(vUv - vec2(0.0, texel.y));
    vec3 up = viewAt(vUv + vec2(0.0, texel.y)) - p;
    vec3 n = normalize(cross(abs(left.z) < abs(right.z) ? left : right, abs(down.z) < abs(up.z) ? down : up));

    const float RADIUS = 0.9; // m
    vec2 reach = RADIUS * vec2(projection[0][0], projection[1][1]) * 0.5 / -p.z;
    reach = min(reach, vec2(0.14));
    float sum = 0.0;
    for (int i = 0; i < 9; i++) {
      float r = sqrt((float(i) + 0.5) / 9.0);
      float angle = float(i) * 2.4 + noise * 6.2831853;
      vec3 v = viewAt(vUv + vec2(cos(angle), sin(angle)) * r * reach) - p;
      float d2 = dot(v, v);
      sum += max(dot(v, n) - 0.012 * -p.z * 0.35, 0.0) / (d2 + 0.03) * step(d2, RADIUS * RADIUS * 1.6);
    }
    float shade = clamp(1.0 - sum * 0.17, 0.25, 1.0);
    return mix(shade, 1.0, smoothstep(40.0, 70.0, -p.z));
  }
  #endif

  #ifdef USE_RAYS
  uniform highp sampler2DShadow shadowMap;
  uniform mat4 shadowMatrices[2];

  bool inside(vec3 s, float left) {
    return s.x > left + 0.004 && s.x < left + 0.496 && s.y > 0.004 && s.y < 0.996 && s.z < 1.0;
  }

  // Las dos cascadas comparten textura: la cercana a la izquierda y la amplia a la derecha
  float lightAt(vec3 p) {
    vec3 s = (shadowMatrices[0] * vec4(p, 1.0)).xyz;
    bool covered = inside(s, 0.0);
    if (!covered) {
      s = (shadowMatrices[1] * vec4(p, 1.0)).xyz;
      covered = inside(s, 0.5);
    }
    float light = 1.0;
    if (covered) light = textureLod(shadowMap, s, 0.0);
    return light;
  }

  // Recorre el rayo de la cámara y suma los tramos a los que llega el sol
  float volumetricLight(float noise) {
    const float REACH = 85.0;
    const int STEPS = 18;
    vec3 ray = worldAt(vUv, texture2D(depthMap, vUv).r) - cameraPlace;
    float distance = length(ray);
    vec3 direction = ray / distance;
    distance = min(distance, REACH);
    float sum = 0.0;
    for (int i = 0; i < STEPS; i++) {
      float t = (float(i) + noise) / float(STEPS);
      sum += lightAt(cameraPlace + direction * distance * t * t) * t * 2.0; // más muestras cerca
    }
    float towards = max(dot(direction, sun), 0.0);
    float scatter = 0.22 + 1.5 * pow(towards, 6.0);
    return sum / float(STEPS) * (distance / REACH) * scatter;
  }
  #endif

  void main() {
    float noise = grain(gl_FragCoord.xy);
    vec2 result = vec2(1.0, 0.0);
    #ifdef USE_AO
      result.r = ambientOcclusion(noise);
    #endif
    #ifdef USE_RAYS
      result.g = volumetricLight(noise);
    #endif
    gl_FragColor = vec4(result, 0.0, 1.0);
  }`;

/** Difumina el grano sin cruzar los bordes de los objetos. */
export const blurShader = /* glsl */ `
  ${common}
  uniform sampler2D source;
  uniform vec2 texel;
  float closeness(float depth) { return 1.0 / (1.0001 - depth); }
  void main() {
    float center = closeness(texture2D(depthMap, vUv).r);
    vec2 sum = vec2(0.0);
    float total = 0.0;
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        vec2 uv = vUv + vec2(float(x), float(y)) * texel * 1.5;
        float weight = exp(-abs(closeness(texture2D(depthMap, uv).r) - center) / center * 12.0) + 0.001;
        sum += texture2D(source, uv).rg * weight;
        total += weight;
      }
    }
    gl_FragColor = vec4(sum / total, 0.0, 1.0);
  }`;

export const finalShader = /* glsl */ `
  ${common}
  ${worldPosition}
  uniform sampler2D colorMap;
  uniform sampler2D halfMap;
  uniform mat4 previousView;
  uniform float blurAmount;
  uniform vec2 pixels;
  uniform mat4 carInverse;
  uniform vec3 carSize; // medio ancho, alto, medio largo

  // Los píxeles del coche del jugador no se emborronan ni manchan a los demás
  bool isCar(vec2 uv, float depth) {
    vec3 p = (carInverse * vec4(worldAt(uv, depth), 1.0)).xyz;
    return abs(p.x) < carSize.x && p.y > 0.03 && p.y < carSize.y && abs(p.z) < carSize.z;
  }

  void main() {
    vec3 color = texture2D(colorMap, vUv).rgb;

    #ifdef BLUR_SAMPLES
      float depth = texture2D(depthMap, vUv).r;
      if (!isCar(vUv, depth)) {
        vec4 before = previousView * vec4(worldAt(vUv, depth), 1.0);
        vec2 move = (vUv - (before.xy / before.w * 0.5 + 0.5)) * blurAmount;
        move *= min(1.0, 0.045 / max(length(move), 0.0001));
        if (before.w > 0.0 && length(move * pixels) > 1.0) {
          float total = 1.0;
          float noise = grain(gl_FragCoord.xy) - 0.5;
          for (int i = 0; i < BLUR_SAMPLES; i++) {
            vec2 uv = vUv + move * ((float(i) + 0.5 + noise) / float(BLUR_SAMPLES) - 0.5);
            if (isCar(uv, textureLod(depthMap, uv, 0.0).r)) continue;
            color += textureLod(colorMap, uv, 0.0).rgb;
            total += 1.0;
          }
          color /= total;
        }
      }
    #endif

    #if defined(USE_AO) || defined(USE_RAYS)
      vec2 air = texture2D(halfMap, vUv).rg;
      color *= air.r;
      color += vec3(1.0, 0.58, 0.27) * air.g * 0.34;
    #endif

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
