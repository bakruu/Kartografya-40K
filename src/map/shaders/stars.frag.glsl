precision mediump float;

varying vec3 vColor;
varying float vWorld;
varying float vSelected;
varying float vHovered;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;

  if (vWorld < 0.5) {
    // Background star: a soft round glow.
    gl_FragColor = vec4(vColor * pow(1.0 - d, 1.8), 1.0);
    return;
  }

  // World: a bright core inside a gold ring. Selection turns the ring crimson and adds an outer
  // ring, so it is told apart by shape as well as by color.
  float core = pow(smoothstep(0.5, 0.0, d), 1.5);
  float ring = smoothstep(0.09, 0.0, abs(d - 0.72));
  float outer = vSelected * smoothstep(0.06, 0.0, abs(d - 0.93));
  vec3 gold = vec3(0.86, 0.68, 0.32);
  vec3 crimson = vec3(0.95, 0.25, 0.16);
  vec3 ringColor = mix(gold, crimson, vSelected) * (0.75 + 0.5 * max(vSelected, vHovered));
  gl_FragColor = vec4(vColor * core + ringColor * ring + crimson * outer, 1.0);
}
