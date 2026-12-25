import { BufferAttribute, BufferGeometry, Points, PointsMaterial, type Vector3 } from 'three';

const STAR_COUNT = 2500;
const RADIUS = 900;

export interface SkyboxLayer {
  object: Points;
  /** Keeps the sky centered on the camera, so it looks infinitely far away. */
  follow(position: Vector3): void;
  dispose(): void;
}

/** Faint distant stars on a sphere behind everything else, for depth when the view tilts. */
export function createSkybox(): SkyboxLayer {
  let seed = 7;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const positions = new Float32Array(STAR_COUNT * 3);
  const colors = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    // Uniform points on a sphere.
    const u = random() * 2 - 1;
    const angle = random() * 2 * Math.PI;
    const ring = Math.sqrt(1 - u * u);
    positions.set(
      [RADIUS * ring * Math.cos(angle), RADIUS * u, RADIUS * ring * Math.sin(angle)],
      i * 3,
    );
    const brightness = 0.15 + 0.45 * random() ** 3;
    colors.set([brightness, brightness * 0.95, brightness * 1.1], i * 3);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const material = new PointsMaterial({
    size: 1.6,
    sizeAttenuation: false,
    vertexColors: true,
    depthWrite: false,
  });

  const object = new Points(geometry, material);
  object.frustumCulled = false;
  object.renderOrder = 0;

  return {
    object,
    follow(position) {
      object.position.copy(position);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
