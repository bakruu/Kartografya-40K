// Lights the cloud cover baked by planet-bake.frag.glsl (blue channel of the masks).
uniform sampler2D uMasks;
uniform vec3 uSunDirection;
uniform vec3 uColor;

varying vec2 vUv;
varying vec3 vWorldNormal;

void main() {
  float alpha = texture2D(uMasks, vUv).b;
  float sunlight = dot(normalize(vWorldNormal), uSunDirection);
  vec3 color = uColor * (0.04 + 1.05 * max(sunlight, 0.0));
  // Clouds fade out on the night side so city lights show through.
  gl_FragColor = vec4(color, alpha * smoothstep(-0.35, 0.15, sunlight));
}
