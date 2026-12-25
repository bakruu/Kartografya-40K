varying vec2 vUv;

void main() {
  float d = length(vUv - 0.5) * 2.0;
  float core = exp(-d * 14.0) * 2.5;
  float glow = pow(max(1.0 - d, 0.0), 3.0) * 0.55;
  gl_FragColor = vec4(vec3(1.0, 0.9, 0.74) * (core + glow), 1.0);
}
