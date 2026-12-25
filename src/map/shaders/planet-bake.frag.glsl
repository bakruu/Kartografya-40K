// Runs once per world, into equirectangular textures laid out like SphereGeometry's UVs.
// Pass 0: rgb = surface color. Pass 1: r = water, g = night lights, b = cloud cover.
// Masks get their own channels so texture filtering never blends one into another.
uniform float uPass;
uniform float uSeed;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uLow;
uniform vec3 uHigh;
uniform vec3 uPeak;
uniform float uSeaLevel;
uniform float uIce;
uniform float uScale;
uniform float uLightAmount;
uniform float uClouds;

varying vec2 vUv;

void main() {
  // The same direction SphereGeometry gives the vertex at this UV.
  float phi = vUv.x * 6.28318530718;
  float theta = (1.0 - vUv.y) * 3.14159265359;
  vec3 direction = vec3(-cos(phi) * sin(theta), cos(theta), sin(phi) * sin(theta));

  vec3 p = direction * uScale + vec3(uSeed * 1.37, uSeed * 0.71, uSeed * 2.11);
  float detail = fbm3(p * 4.0);
  float height = fbm3(p) * 0.75 + detail * 0.25;

  // fbm sits roughly between 0.2 and 0.8.
  float sea = 0.2 + uSeaLevel * 0.6;
  float water = uSeaLevel > 0.0 ? 1.0 - step(sea, height) : 0.0;

  float latitude = abs(direction.y) + (detail - 0.5) * 0.12;
  float ice = uIce > 0.0 ? smoothstep(1.0 - uIce, 1.04 - uIce, latitude) : 0.0;

  if (uPass < 0.5) {
    vec3 land = mix(uLow, uHigh, smoothstep(sea, sea + 0.25, height));
    land = mix(land, uPeak, smoothstep(sea + 0.22, sea + 0.36, height));
    vec3 ocean = mix(uDeep, uShallow, smoothstep(sea - 0.18, sea, height));
    vec3 color = mix(mix(land, ocean, water), vec3(0.92, 0.95, 1.0), ice);
    // Fine terrain variation keeps lit plains from looking flat.
    color *= 0.82 + 0.36 * detail;
    gl_FragColor = vec4(color, 1.0);
    return;
  }

  // Cities, forges or lava: settled regions, speckled.
  float regions = smoothstep(0.62 - 0.24 * uLightAmount, 0.74, fbm3(p * 2.5 + 11.0));
  float speckle = smoothstep(0.42, 0.72, noise3(p * 46.0)) * 0.75 + smoothstep(0.55, 0.8, noise3(p * 13.0)) * 0.5;
  float lights = clamp(regions * speckle * (1.0 - ice) * (1.0 - water), 0.0, 1.0);

  vec3 c = direction * 2.6 + vec3(0.0, 0.0, uSeed * 1.9);
  float cover = fbm3(c + fbm3(c * 1.8) * 0.6);
  float clouds = smoothstep(0.62 - uClouds * 0.24, 0.82, cover) * min(uClouds * 1.4, 1.0);

  gl_FragColor = vec4(water, lights, clouds, 1.0);
}
