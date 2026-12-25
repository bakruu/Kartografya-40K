import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three';
import fragmentShader from '../shaders/stars.frag.glsl?raw';
import vertexShader from '../shaders/stars.vert.glsl?raw';
import { GALAXY_ARM_SCALE, GALAXY_ARMS, GALAXY_RADIUS, GALAXY_TWIST } from './galaxy';

// Phase 7 ties this to the quality tiers.
export const BACKGROUND_STAR_COUNT = 12000;

const BULGE_STAR_SHARE = 0.18;
const ARM_STAR_SHARE = 0.72;
const ARM_SPREAD = 0.3;
const BULGE_RADIUS = 7;
const WORLD_COLOR = [1.9, 1.7, 1.25] as const;
const WORLD_SIZE = 0.9;
const WORLD_MIN_PIXELS = 15;
const STAR_MIN_PIXELS = 1.3;

export interface StarPosition {
  x: number;
  y: number;
  z: number;
}

export interface StarsLayer {
  object: Points;
  /** Worlds occupy the first vertices, in input order; background stars follow. */
  worldCount: number;
  setViewport(drawingBufferHeight: number, fovRadians: number, pixelRatio: number): void;
  /** World indexes to emphasize. Uses uniforms, so no vertex data is uploaded again. */
  setHighlight(hovered: number | null, selected: number | null): void;
  dispose(): void;
}

/** Small seeded generator, so the galaxy looks the same on every visit and in every test. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface BackgroundStar extends StarPosition {
  color: [number, number, number];
  size: number;
}

function backgroundStar(random: () => number): BackgroundStar {
  const gaussian = () => (random() + random() + random() - 1.5) / 1.5;
  const brightness = 0.4 + 0.6 * random();
  const kind = random();

  if (kind < BULGE_STAR_SHARE) {
    // Old, warm stars packed into a flattened ball around the core.
    const r = BULGE_RADIUS * random() ** 0.8;
    const angle = random() * 2 * Math.PI;
    return {
      x: r * Math.cos(angle),
      y: gaussian() * 2.4 * (1 - r / BULGE_RADIUS) ** 0.5,
      z: r * Math.sin(angle),
      color: [brightness, brightness * 0.78, brightness * 0.52],
      size: 0.1 + 0.2 * random() ** 3,
    };
  }

  const r = GALAXY_RADIUS * random() ** 1.3;
  const onArm = kind < BULGE_STAR_SHARE + ARM_STAR_SHARE;
  const angle = onArm
    ? (Math.floor(random() * GALAXY_ARMS) * 2 * Math.PI) / GALAXY_ARMS +
      GALAXY_TWIST * Math.log(1 + r / GALAXY_ARM_SCALE) +
      gaussian() * ARM_SPREAD
    : random() * 2 * Math.PI;
  // Young blue-white stars on the arms, yellower ones between them.
  const blue = onArm ? 0.6 + 0.4 * random() : 0.2 * random();
  return {
    x: r * Math.cos(angle),
    y: gaussian() * (0.25 + 1.2 * (1 - r / GALAXY_RADIUS)),
    z: r * Math.sin(angle),
    color: [
      brightness * (0.95 - 0.25 * blue),
      brightness * (0.85 - 0.05 * blue),
      brightness * (0.65 + 0.4 * blue),
    ],
    size: 0.1 + (onArm ? 0.34 : 0.2) * random() ** 4,
  };
}

export function createStars(worlds: readonly StarPosition[]): StarsLayer {
  const count = worlds.length + BACKGROUND_STAR_COUNT;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const minPixels = new Float32Array(count);
  const random = createRandom(40000);

  for (let i = 0; i < count; i++) {
    const world = worlds[i];
    if (world) {
      positions.set([world.x, world.y, world.z], i * 3);
      colors.set(WORLD_COLOR, i * 3);
      sizes[i] = WORLD_SIZE;
      minPixels[i] = WORLD_MIN_PIXELS;
    } else {
      const star = backgroundStar(random);
      positions.set([star.x, star.y, star.z], i * 3);
      colors.set(star.color, i * 3);
      sizes[i] = star.size;
      minPixels[i] = STAR_MIN_PIXELS;
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new BufferAttribute(sizes, 1));
  geometry.setAttribute('aMinPixels', new BufferAttribute(minPixels, 1));

  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uPixelScale: { value: 1 },
      uPixelRatio: { value: 1 },
      uHovered: { value: -1 },
      uSelected: { value: -1 },
      uWorldCount: { value: worlds.length },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  const object = new Points(geometry, material);
  object.frustumCulled = false;
  object.renderOrder = 2;

  return {
    object,
    worldCount: worlds.length,
    setViewport(drawingBufferHeight, fovRadians, pixelRatio) {
      const { uPixelScale, uPixelRatio } = material.uniforms;
      if (uPixelScale) uPixelScale.value = drawingBufferHeight / (2 * Math.tan(fovRadians / 2));
      if (uPixelRatio) uPixelRatio.value = pixelRatio;
    },
    setHighlight(hovered, selected) {
      const { uHovered, uSelected } = material.uniforms;
      if (uHovered) uHovered.value = hovered ?? -1;
      if (uSelected) uSelected.value = selected ?? -1;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
