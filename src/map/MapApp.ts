import { type PerspectiveCamera, Scene } from 'three';
import { CAMERA_FOV_RADIANS, createMapCamera } from './camera';
import type { DebugOverlay } from './debug';
import { createEventBus, type EventBus, type MapEvents, type MapView } from './events';
import { createGalaxy } from './layers/galaxy';
import { createLabels } from './layers/labels';
import { createSkybox } from './layers/skybox';
import { createStars } from './layers/stars';
import { attachPointerPicking, pickWorld } from './picking';
import { createPlanetView, type PlanetAppearance } from './planet/PlanetView';
import { createRenderer, createRenderLoop } from './renderer';

/** How long the screen takes to fade to black, and back, between the galaxy and a planet. */
const FADE_MS = 320;

export interface MapWorld {
  slug: string;
  name: string;
  position: { x: number; y: number; z: number };
  /** Higher wins when world labels overlap. */
  priority?: number;
  /** Without it, the world has no close-up view. */
  appearance?: PlanetAppearance;
}

export interface MapData {
  worlds: readonly MapWorld[];
}

export interface MapOptions {
  /** Shows the FPS and draw call readout. */
  debug?: boolean;
}

export interface MapApp {
  on: EventBus<MapEvents>['on'];
  /**
   * Highlights a world, flies to it and then opens its close-up, or returns to the galaxy and
   * clears the highlight when null.
   */
  select(slug: string | null, options?: { instant?: boolean }): void;
  /** Leaves the close-up and shows the galaxy, keeping the selection. */
  showGalaxy(): void;
  /**
   * Space covered by UI along the right and bottom edges, in CSS pixels. The view is centered in
   * what is left, so a panel never hides the selected world.
   */
  setFocusInset(inset: { right: number; bottom: number }): void;
  dispose(): void;
}

/** Throws if WebGL is unavailable; the caller decides what to show instead. */
export function init(canvas: HTMLCanvasElement, data: MapData, options: MapOptions = {}): MapApp {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = createRenderer(canvas);
  const mapCamera = createMapCamera(canvas);
  const { camera, controls } = mapCamera;
  const galaxy = createGalaxy();
  const positions = data.worlds.map((world) => world.position);
  const stars = createStars(positions);
  const events = createEventBus<MapEvents>();
  const planetView = createPlanetView(canvas, renderer, reducedMotion);

  const skybox = createSkybox();
  const scene = new Scene();
  scene.add(skybox.object, galaxy.object, stars.object);

  const container = canvas.parentElement ?? document.body;
  const labels = createLabels(container, data.worlds, (slug) => {
    if (view === 'galaxy') events.emit('select', { slug });
  });

  const fade = document.createElement('div');
  fade.setAttribute('aria-hidden', 'true');
  fade.style.cssText = `position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity ${FADE_MS}ms ease;z-index:1;`;
  container.append(fade);

  let debug: DebugOverlay | undefined;
  let disposed = false;
  if (options.debug) {
    // Loaded on demand so the overlay stays out of what production pages download.
    void import('./debug').then(({ createDebugOverlay }) => {
      if (!disposed) debug = createDebugOverlay(renderer, container);
    });
  }

  let view: MapView = 'galaxy';
  let hoveredIndex: number | null = null;
  let selectedIndex: number | null = null;
  /** Set while flying to a world whose close-up should open on arrival. */
  let closeUpAfterFlight: number | null = null;
  let inset = { right: 0, bottom: 0 };
  const timers = new Set<number>();

  const loop = createRenderLoop(
    () => {
      const now = performance.now();
      if (view === 'planet') {
        const moving = planetView.update(now / 1000);
        skybox.follow(planetView.camera.position);
        renderer.render(planetView.scene, planetView.camera);
        debug?.frame();
        if (moving) loop.request();
        return;
      }

      const flying = mapCamera.updateFly(now);
      // While damping settles, this update emits 'change', which requests the next frame.
      controls.update();
      skybox.follow(camera.position);
      renderer.render(scene, camera);
      labels.update(camera, canvas.clientWidth, canvas.clientHeight, hoveredIndex, selectedIndex);
      debug?.frame();
      if (flying) loop.request();
      else if (closeUpAfterFlight !== null) {
        const index = closeUpAfterFlight;
        closeUpAfterFlight = null;
        openCloseUp(index, false);
      }
    },
    {
      requestAnimationFrame: (callback) => window.requestAnimationFrame(callback),
      cancelAnimationFrame: (handle) => window.cancelAnimationFrame(handle),
    },
  );

  const later = (callback: () => void, ms: number) => {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      if (!disposed) callback();
    }, ms);
    timers.add(timer);
  };

  /** Fades to black, swaps what is shown, then fades back in. */
  const transition = (swap: () => void, instant: boolean) => {
    if (instant || reducedMotion) {
      swap();
      return;
    }
    fade.style.opacity = '1';
    later(() => {
      swap();
      later(() => {
        fade.style.opacity = '0';
      }, 60);
    }, FADE_MS);
  };

  const setView = (next: MapView) => {
    view = next;
    const planet = next === 'planet';
    controls.enabled = !planet;
    planetView.setEnabled(planet);
    labels.setVisible(!planet);
    (planet ? planetView.scene : scene).add(skybox.object);
    if (planet) picking.clearHover();
    canvas.dataset.view = next;
    const slug = selectedIndex === null ? null : (data.worlds[selectedIndex]?.slug ?? null);
    events.emit('view', { view: next, slug });
    loop.request();
  };

  function openCloseUp(index: number, instant: boolean) {
    const appearance = data.worlds[index]?.appearance;
    if (!appearance || index !== selectedIndex) return;
    transition(() => {
      planetView.show(appearance);
      setView('planet');
    }, instant);
  }

  const showHighlight = () => {
    stars.setHighlight(hoveredIndex, selectedIndex);
    loop.request();
  };

  const picking = attachPointerPicking(
    canvas,
    (x, y, radius) =>
      view === 'galaxy'
        ? pickWorld(
            x,
            y,
            positions,
            camera,
            { width: canvas.clientWidth, height: canvas.clientHeight },
            radius,
          )
        : null,
    {
      onHover(index, x, y) {
        hoveredIndex = index;
        showHighlight();
        const slug = index === null ? null : (data.worlds[index]?.slug ?? null);
        events.emit('hover', { slug, x, y });
      },
      onClick(index) {
        // Clicks in the close-up turn the planet; they never change the selection.
        if (view !== 'galaxy') return;
        const slug = index === null ? null : (data.worlds[index]?.slug ?? null);
        events.emit('select', { slug });
      },
    },
  );

  const requestFrame = () => loop.request();
  // A drag or zoom cancels the flight, and with it the close-up waiting at its end.
  const onControlsStart = () => {
    picking.clearHover();
    closeUpAfterFlight = null;
  };
  controls.addEventListener('change', requestFrame);
  controls.addEventListener('start', onControlsStart);
  planetView.controls.addEventListener('change', requestFrame);
  const onContextRestored = () => {
    // Baked planet maps live on the GPU and are lost with the context.
    planetView.restore();
    loop.request();
  };
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  const applyInset = (target: PerspectiveCamera, width: number, height: number) => {
    const shiftX = Math.round(inset.right / 2);
    const shiftY = Math.round(inset.bottom / 2);
    if (shiftX === 0 && shiftY === 0) target.clearViewOffset();
    else target.setViewOffset(width, height, shiftX, shiftY, width, height);
  };

  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height, false);
    mapCamera.setAspect(width / height);
    planetView.setAspect(width / height);
    applyInset(camera, width, height);
    applyInset(planetView.camera, width, height);
    const pixelRatio = renderer.getPixelRatio();
    stars.setViewport(height * pixelRatio, CAMERA_FOV_RADIANS, pixelRatio);
    loop.request();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  const syncVisibility = () => {
    if (document.hidden) loop.pause();
    else loop.resume();
  };
  document.addEventListener('visibilitychange', syncVisibility);
  syncVisibility();

  resize();
  canvas.dataset.view = view;

  return {
    on: events.on,
    select(slug, { instant = false } = {}) {
      const index = data.worlds.findIndex((world) => world.slug === slug);
      const world = data.worlds[index];
      closeUpAfterFlight = null;

      if (!world) {
        selectedIndex = null;
        showHighlight();
        if (view === 'planet') transition(() => setView('galaxy'), instant);
        return;
      }

      selectedIndex = index;
      picking.clearHover();
      showHighlight();

      if (view === 'planet') {
        // From one close-up straight to another; the galaxy camera waits at the new world.
        mapCamera.flyTo(world.position, { instant: true });
        openCloseUp(index, instant);
        return;
      }

      mapCamera.flyTo(world.position, { instant });
      if (instant) openCloseUp(index, true);
      else closeUpAfterFlight = index;
      loop.request();
    },
    showGalaxy() {
      closeUpAfterFlight = null;
      if (view === 'planet') transition(() => setView('galaxy'), false);
    },
    setFocusInset(next) {
      if (next.right === inset.right && next.bottom === inset.bottom) return;
      inset = next;
      resize();
    },
    dispose() {
      disposed = true;
      for (const timer of timers) window.clearTimeout(timer);
      loop.stop();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', syncVisibility);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.removeEventListener('change', requestFrame);
      controls.removeEventListener('start', onControlsStart);
      planetView.controls.removeEventListener('change', requestFrame);
      picking.dispose();
      events.clear();
      mapCamera.dispose();
      planetView.dispose();
      galaxy.dispose();
      stars.dispose();
      skybox.dispose();
      labels.dispose();
      fade.remove();
      debug?.dispose();
      renderer.dispose();
    },
  };
}
