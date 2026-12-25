import { type Camera, Vector3 } from 'three';

const OFFSET_X = 12;
const OFFSET_Y = -9;
const PADDING = 3;

export interface LabelCandidate {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Greedy label placement: candidates come in priority order, and each is shown only if it does
 * not overlap one already shown. Returns the indexes to show.
 */
export function placeLabels(candidates: readonly (LabelCandidate | null)[]): Set<number> {
  const placed: LabelCandidate[] = [];
  const shown = new Set<number>();
  candidates.forEach((candidate, index) => {
    if (!candidate) return;
    const overlaps = placed.some(
      (other) =>
        candidate.x < other.x + other.width + PADDING &&
        candidate.x + candidate.width + PADDING > other.x &&
        candidate.y < other.y + other.height + PADDING &&
        candidate.y + candidate.height + PADDING > other.y,
    );
    if (overlaps) return;
    placed.push(candidate);
    shown.add(index);
  });
  return shown;
}

export interface LabeledWorld {
  slug: string;
  name: string;
  position: { x: number; y: number; z: number };
  /** Higher wins when labels overlap. */
  priority?: number;
}

export interface LabelsLayer {
  /** Repositions labels for the current camera. Call after each rendered frame. */
  update(
    camera: Camera,
    width: number,
    height: number,
    hovered: number | null,
    selected: number | null,
  ): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

/**
 * World names as HTML over the canvas. They are decorative for assistive technology, since the
 * sidebar list already names every world, but clicking one selects that world.
 */
export function createLabels(
  parent: HTMLElement,
  worlds: readonly LabeledWorld[],
  onSelect: (slug: string) => void,
): LabelsLayer {
  const container = document.createElement('div');
  container.className = 'map-labels';
  container.setAttribute('aria-hidden', 'true');
  parent.append(container);

  const elements = worlds.map((world) => {
    const element = document.createElement('span');
    element.className = 'map-label';
    // Lore names are English in both languages; this keeps Turkish uppercasing (i → İ) off them.
    element.lang = 'en';
    element.textContent = world.name;
    element.dataset.slug = world.slug;
    element.hidden = true;
    container.append(element);
    return element;
  });

  let sizes: { width: number; height: number }[] = [];
  const measure = () => {
    sizes = elements.map((element) => {
      const wasHidden = element.hidden;
      element.hidden = false;
      const size = { width: element.offsetWidth, height: element.offsetHeight };
      element.hidden = wasHidden;
      return size;
    });
  };
  measure();
  // Label widths change once the display font has loaded.
  void document.fonts?.ready.then(measure);

  const onClick = (event: MouseEvent) => {
    const slug = (event.target as HTMLElement).closest<HTMLElement>('.map-label')?.dataset.slug;
    if (slug) onSelect(slug);
  };
  container.addEventListener('click', onClick);

  const projected = new Vector3();
  const lastTransform: string[] = [];

  return {
    update(camera, width, height, hovered, selected) {
      const order = worlds.map((_, index) => index);
      // Selected and hovered labels win any overlap, then more prominent worlds.
      order.sort((a, b) => rank(b) - rank(a) || a - b);
      function rank(index: number) {
        const emphasis = index === selected ? 1000 : index === hovered ? 500 : 0;
        return emphasis + (worlds[index]?.priority ?? 0);
      }

      const candidates = order.map((index) => {
        const world = worlds[index];
        const size = sizes[index];
        if (!world || !size) return null;
        projected.set(world.position.x, world.position.y, world.position.z).project(camera);
        if (Math.abs(projected.z) > 1) return null;
        const x = ((projected.x + 1) / 2) * width + OFFSET_X;
        const y = ((1 - projected.y) / 2) * height + OFFSET_Y;
        if (x > width || y > height || x + size.width < 0 || y + size.height < 0) return null;
        return { x, y, width: size.width, height: size.height };
      });

      const shown = placeLabels(candidates);
      order.forEach((worldIndex, orderIndex) => {
        const element = elements[worldIndex];
        const candidate = candidates[orderIndex];
        if (!element) return;
        const visible = shown.has(orderIndex) && candidate !== null && candidate !== undefined;
        element.hidden = !visible;
        if (!visible || !candidate) return;
        const transform = `translate(${Math.round(candidate.x)}px, ${Math.round(candidate.y)}px)`;
        if (lastTransform[worldIndex] !== transform) {
          element.style.transform = transform;
          lastTransform[worldIndex] = transform;
        }
        element.dataset.state =
          worldIndex === selected ? 'selected' : worldIndex === hovered ? 'hovered' : '';
      });
    },
    setVisible(visible) {
      container.hidden = !visible;
    },
    dispose() {
      container.removeEventListener('click', onClick);
      container.remove();
    },
  };
}
