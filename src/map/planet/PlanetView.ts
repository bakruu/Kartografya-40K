import {
  AdditiveBlending,
  BackSide,
  FrontSide,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import atmosphereFragment from '../shaders/atmosphere.frag.glsl?raw';
import bakeVertex from '../shaders/bake.vert.glsl?raw';
import cloudsFragment from '../shaders/clouds.frag.glsl?raw';
import noise from '../shaders/noise3.glsl?raw';
import planetFragment from '../shaders/planet.frag.glsl?raw';
import planetVertex from '../shaders/planet.vert.glsl?raw';
import planetBakeFragment from '../shaders/planet-bake.frag.glsl?raw';
import sunFragment from '../shaders/sun.frag.glsl?raw';
import sunVertex from '../shaders/sun.vert.glsl?raw';
import { type PlanetType, planetPresets } from './presets';

const SUN_DIRECTION = new Vector3(-1, 0.25, 0.75).normalize();
const START_POSITION = new Vector3(0.75, 0.6, 4.4);
/** Radians per second: the planet turns, and its clouds drift a little faster. */
const SPIN_SPEED = 0.04;
const CLOUD_DRIFT = 0.012;
const ORBIT_SPEED = 0.35;
/** Size of the baked equirectangular maps. */
const BAKE_WIDTH = 1024;
const BAKE_HEIGHT = 512;

export interface PlanetAppearance {
  planet: PlanetType;
  seed: number;
}

export interface PlanetView {
  scene: Scene;
  camera: PerspectiveCamera;
  controls: OrbitControls;
  /** Switches to another world and resets the camera. */
  show(appearance: PlanetAppearance): void;
  /** Bakes the current world again, after the WebGL context was lost and restored. */
  restore(): void;
  setEnabled(enabled: boolean): void;
  setAspect(aspect: number): void;
  /** Advances spin, clouds and orbit. Returns true while there is more motion to draw. */
  update(seconds: number): boolean;
  dispose(): void;
}

const vec = (rgb: readonly [number, number, number]) => new Vector3(...rgb);

function setUniforms(material: ShaderMaterial, values: Record<string, unknown>) {
  for (const [name, value] of Object.entries(values)) {
    const uniform = material.uniforms[name];
    if (uniform) uniform.value = value;
  }
}

/**
 * The close-up of one world. The expensive noise runs once per world, into textures; each frame
 * only reads those textures and lights them, so the view stays smooth on modest phones.
 */
export function createPlanetView(
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  reducedMotion: boolean,
): PlanetView {
  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 1, 0.05, 2000);
  camera.position.copy(START_POSITION);

  const controls = new OrbitControls(camera, canvas);
  controls.enabled = false;
  controls.enablePan = false;
  controls.enableDamping = !reducedMotion;
  controls.dampingFactor = 0.08;
  controls.minDistance = 1.6;
  controls.maxDistance = 8;
  controls.autoRotate = !reducedMotion;
  controls.autoRotateSpeed = ORBIT_SPEED;

  // Baking: a full-screen quad renders the color map, then the mask map.
  const surfaceMap = new WebGLRenderTarget(BAKE_WIDTH, BAKE_HEIGHT, {
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  // r = water, g = night lights, b = cloud cover.
  const maskMap = new WebGLRenderTarget(BAKE_WIDTH, BAKE_HEIGHT, {
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  const bakeCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bakeQuad = new PlaneGeometry(2, 2);
  const surfaceBake = new ShaderMaterial({
    vertexShader: bakeVertex,
    fragmentShader: `${noise}\n${planetBakeFragment}`,
    uniforms: Object.fromEntries(
      [
        'uSeed',
        'uDeep',
        'uShallow',
        'uLow',
        'uHigh',
        'uPeak',
        'uSeaLevel',
        'uIce',
        'uScale',
        'uLightAmount',
        'uClouds',
        'uPass',
      ].map((name) => [name, { value: 0 }]),
    ),
  });
  const bakeMesh = new Mesh(bakeQuad, surfaceBake);
  const bakeScene = new Scene();
  bakeScene.add(bakeMesh);

  const bake = (pass: number, target: WebGLRenderTarget) => {
    setUniforms(surfaceBake, { uPass: pass });
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(bakeScene, bakeCamera);
    renderer.setRenderTarget(previous);
  };

  const sphere = new SphereGeometry(1, 128, 96);

  const surfaceMaterial = new ShaderMaterial({
    vertexShader: planetVertex,
    fragmentShader: planetFragment,
    uniforms: {
      uSurface: { value: surfaceMap.texture },
      uMasks: { value: maskMap.texture },
      uSunDirection: { value: SUN_DIRECTION },
      uLightColor: { value: new Vector3() },
      uLightAmount: { value: 0 },
    },
  });
  const surface = new Mesh(sphere, surfaceMaterial);

  const cloudsMaterial = new ShaderMaterial({
    vertexShader: planetVertex,
    fragmentShader: cloudsFragment,
    uniforms: {
      uMasks: { value: maskMap.texture },
      uSunDirection: { value: SUN_DIRECTION },
      uColor: { value: new Vector3(1, 1, 1) },
    },
    transparent: true,
    depthWrite: false,
  });
  const clouds = new Mesh(sphere, cloudsMaterial);
  clouds.scale.setScalar(1.012);

  const atmosphereMaterial = (halo: boolean) =>
    new ShaderMaterial({
      vertexShader: planetVertex,
      fragmentShader: atmosphereFragment,
      uniforms: {
        uSunDirection: { value: SUN_DIRECTION },
        uColor: { value: new Vector3() },
        uStrength: { value: 0 },
        uHalo: { value: halo ? 1 : 0 },
      },
      side: halo ? BackSide : FrontSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
  const haloMaterial = atmosphereMaterial(true);
  const rimMaterial = atmosphereMaterial(false);
  const halo = new Mesh(sphere, haloMaterial);
  halo.scale.setScalar(1.14);
  const rim = new Mesh(sphere, rimMaterial);
  rim.scale.setScalar(1.02);

  const sunGeometry = new PlaneGeometry(1, 1);
  const sunMaterial = new ShaderMaterial({
    vertexShader: sunVertex,
    fragmentShader: sunFragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const sun = new Mesh(sunGeometry, sunMaterial);
  sun.position.copy(SUN_DIRECTION).multiplyScalar(120);
  sun.scale.setScalar(26);

  const planet = new Mesh();
  planet.add(surface, clouds);
  scene.add(sun, planet, rim, halo);

  let current: PlanetAppearance | null = null;
  let last: number | null = null;

  const bakeCurrent = () => {
    if (!current) return;
    const preset = planetPresets[current.planet];
    setUniforms(surfaceBake, {
      uSeed: current.seed,
      uDeep: vec(preset.deep),
      uShallow: vec(preset.shallow),
      uLow: vec(preset.low),
      uHigh: vec(preset.high),
      uPeak: vec(preset.peak),
      uSeaLevel: preset.seaLevel,
      uIce: preset.ice,
      uScale: preset.scale,
      uLightAmount: preset.lightAmount,
      uClouds: preset.clouds,
    });
    bake(0, surfaceMap);
    bake(1, maskMap);
  };
  let aspect = 1;

  return {
    scene,
    camera,
    controls,
    show(appearance) {
      current = appearance;
      const preset = planetPresets[appearance.planet];
      bakeCurrent();

      setUniforms(surfaceMaterial, {
        uLightColor: vec(preset.lightColor),
        uLightAmount: preset.lightAmount,
      });
      setUniforms(cloudsMaterial, { uColor: vec(preset.cloudColor) });
      clouds.visible = preset.clouds > 0;
      for (const material of [haloMaterial, rimMaterial]) {
        setUniforms(material, {
          uColor: vec(preset.atmosphere),
          uStrength: preset.atmosphereStrength,
        });
      }

      // Each world starts from its own angle, so neighbors do not look alike at first glance.
      planet.rotation.set(0.25, (appearance.seed % 360) * (Math.PI / 180), 0);
      clouds.rotation.set(0, 0, 0);
      // Narrow screens step back, so the whole planet fits across.
      camera.position.copy(START_POSITION).multiplyScalar(1 / Math.min(1, aspect));
      controls.target.set(0, 0, 0);
      controls.update();
      last = null;
    },
    restore() {
      bakeCurrent();
    },
    setEnabled(enabled) {
      controls.enabled = enabled;
      last = null;
    },
    setAspect(next) {
      aspect = next;
      camera.aspect = next;
      camera.updateProjectionMatrix();
    },
    update(seconds) {
      const delta = last === null ? 0 : Math.min(seconds - last, 0.1);
      last = seconds;
      if (!reducedMotion) {
        planet.rotation.y += SPIN_SPEED * delta;
        clouds.rotation.y += CLOUD_DRIFT * delta;
      }
      controls.update(delta);
      sun.quaternion.copy(camera.quaternion);
      return !reducedMotion;
    },
    dispose() {
      controls.dispose();
      sphere.dispose();
      sunGeometry.dispose();
      bakeQuad.dispose();
      surfaceMap.dispose();
      maskMap.dispose();
      for (const material of [
        surfaceMaterial,
        cloudsMaterial,
        haloMaterial,
        rimMaterial,
        sunMaterial,
        surfaceBake,
      ]) {
        material.dispose();
      }
    },
  };
}
