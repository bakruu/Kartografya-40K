uniform vec3 uSunDirection;
uniform vec3 uColor;
uniform float uStrength;
// 1.0 for the outer halo (drawn from its back faces), 0.0 for the rim over the planet's edge.
uniform float uHalo;

varying vec3 vWorldNormal;
varying vec3 vViewNormal;
varying vec3 vViewPosition;

void main() {
  float facing = dot(normalize(vViewNormal), normalize(-vViewPosition));
  // Halo: brightest just outside the planet, fading to nothing at the shell's edge.
  // Rim: brightest where the surface turns away from the camera.
  float glow = uHalo > 0.5
    ? pow(smoothstep(0.0, 0.6, -facing), 1.6)
    : pow(1.0 - max(facing, 0.0), 4.0);

  float sunlight = dot(normalize(vWorldNormal), uSunDirection);
  float lit = 0.12 + 0.88 * smoothstep(-0.35, 0.55, sunlight * (uHalo > 0.5 ? -1.0 : 1.0));
  gl_FragColor = vec4(uColor * glow * lit * uStrength, 1.0);
}
