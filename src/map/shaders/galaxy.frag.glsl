precision highp float;

uniform float uRadius;
uniform float uArms;
uniform float uTwist;
uniform float uArmScale;

varying vec2 vPlane;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float valueNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), u.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amplitude * valueNoise(p);
    p = p * 2.03 + vec2(17.0, 9.0);
    amplitude *= 0.5;
  }
  return sum;
}

void main() {
  float r = length(vPlane);
  float rn = r / uRadius;
  float angle = atan(vPlane.y, vPlane.x);

  // Domain warp, so arms fray and branch instead of being perfect curves.
  vec2 warp = vec2(fbm(vPlane * 0.07), fbm(vPlane * 0.07 + vec2(5.2, 1.3)));
  float clouds = fbm(vPlane * 0.32 + warp * 4.0);
  float fine = fbm(vPlane * 1.3 + warp * 2.0);

  // Same logarithmic spiral as the star distribution in layers/stars.ts.
  float armPhase = uArms * (angle - uTwist * log(1.0 + r / uArmScale)) + (warp.x - 0.5) * 3.0;
  float arm = pow(0.5 + 0.5 * cos(armPhase), 3.0);
  // Dark dust lanes run along the inner edge of each arm.
  float lane = pow(0.5 + 0.5 * cos(armPhase - 0.85), 12.0);
  // Pink star-forming knots scattered along the arms.
  float knots = smoothstep(0.66, 0.85, fbm(vPlane * 0.85 + 11.0)) * arm;

  float edge = smoothstep(1.0, 0.3, rn);
  float disk = exp(-rn * 3.0);
  float core = exp(-r * r / 30.0);
  float bulge = exp(-r * r / 180.0);

  vec3 armColor = mix(vec3(0.78, 0.84, 1.0), vec3(0.42, 0.52, 0.95), smoothstep(0.15, 0.9, rn));
  vec3 coreColor = vec3(1.0, 0.84, 0.58);

  float armLight = arm * (0.45 + 1.0 * clouds) * 0.5;
  float diskLight = disk * 0.32 * (0.55 + 0.7 * fine);
  float absorb = 1.0 - 0.8 * lane * smoothstep(0.06, 0.25, rn) * (0.4 + clouds);

  vec3 color = (armColor * (armLight + diskLight) * edge + vec3(1.0, 0.42, 0.5) * knots * 0.45 * edge) * absorb;
  color += coreColor * (core * 1.4 + bulge * 0.5);
  color += vec3(0.22, 0.15, 0.32) * exp(-rn * 1.4) * 0.14 * edge;

  gl_FragColor = vec4(color, 1.0);
}
