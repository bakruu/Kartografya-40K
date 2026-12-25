// Lights the maps baked by planet-bake.frag.glsl. Cheap per frame: two texture reads.
uniform sampler2D uSurface;
uniform sampler2D uMasks;
uniform vec3 uSunDirection;
uniform vec3 uLightColor;
uniform float uLightAmount;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vToCamera;

void main() {
  vec3 color = texture2D(uSurface, vUv).rgb;
  vec4 masks = texture2D(uMasks, vUv);
  float water = masks.r;
  float lights = masks.g;

  vec3 normal = normalize(vWorldNormal);
  float sunlight = dot(normal, uSunDirection);
  vec3 lit = color * (0.025 + 1.15 * max(sunlight, 0.0));

  // Sun glint on water.
  vec3 halfway = normalize(uSunDirection + normalize(vToCamera));
  lit += water * vec3(1.0, 0.95, 0.85) * pow(max(dot(normal, halfway), 0.0), 60.0) * 0.55;

  // Cities, forges or lava, visible only on the night side.
  float night = 1.0 - smoothstep(-0.15, 0.1, sunlight);
  lit += uLightColor * lights * night * uLightAmount * 1.8;

  gl_FragColor = vec4(lit, 1.0);
}
