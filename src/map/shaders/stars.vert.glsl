attribute vec3 aColor;
attribute float aSize;
attribute float aMinPixels;

// Pixels covered by one world unit at distance 1.
uniform float uPixelScale;
uniform float uPixelRatio;
// Vertex index of the hovered and selected worlds, or -1.
uniform float uHovered;
uniform float uSelected;
// Worlds are the first vertices; everything after them is a background star.
uniform float uWorldCount;

varying vec3 vColor;
varying float vWorld;
varying float vSelected;
varying float vHovered;

void main() {
  float index = float(gl_VertexID);
  bool isSelected = index == uSelected;
  bool isHovered = index == uHovered;
  float emphasis = isSelected ? 1.7 : (isHovered ? 1.35 : 1.0);

  vColor = aColor;
  vWorld = index < uWorldCount ? 1.0 : 0.0;
  vSelected = isSelected ? 1.0 : 0.0;
  vHovered = isHovered ? 1.0 : 0.0;

  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  float size = emphasis * aSize * uPixelScale / max(-viewPosition.z, 0.001);
  gl_PointSize = clamp(size, emphasis * aMinPixels * uPixelRatio, 56.0 * uPixelRatio);
  gl_Position = projectionMatrix * viewPosition;
}
