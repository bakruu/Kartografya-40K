import { expect, type Page } from '@playwright/test';

/**
 * Counts every requestAnimationFrame call on the page. That covers all rendering, with no
 * test hook inside the map code. Call before navigating.
 */
export async function countAnimationFrames(page: Page) {
  await page.addInitScript(() => {
    const original = window.requestAnimationFrame.bind(window);
    const counter = { count: 0 };
    Object.assign(window, { __frames: counter });
    window.requestAnimationFrame = (callback) => {
      counter.count += 1;
      return original(callback);
    };
  });
}

export function framesSoFar(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __frames: { count: number } }).__frames.count);
}

/** Resolves once no animation frame has been requested for a full second. */
export async function waitUntilIdle(page: Page) {
  await expect
    .poll(
      async () => {
        const before = await framesSoFar(page);
        await page.waitForTimeout(1000);
        return (await framesSoFar(page)) - before;
      },
      { timeout: 20_000, intervals: [0] },
    )
    .toBe(0);
}

export async function waitForMap(page: Page) {
  await expect(page.locator('canvas[data-galaxy-map]')).toHaveAttribute('data-state', 'ready');
}

/** Waits for the galaxy or a world's close-up, including the fade between them. */
export async function waitForView(page: Page, view: 'galaxy' | 'planet') {
  await expect(page.locator('canvas[data-galaxy-map]')).toHaveAttribute('data-view', view, {
    timeout: 10_000,
  });
  await page.waitForTimeout(500);
}

/** Brightest channel in a small square of the canvas around a page point. */
export async function brightnessAt(page: Page, x: number, y: number): Promise<number> {
  const canvas = page.locator('canvas[data-galaxy-map]');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('canvas has no size');
  const screenshot = await canvas.screenshot();
  return page.evaluate(
    async ({ base64, px, py, cssWidth }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const scale = image.width / cssWidth;
      const scratch = document.createElement('canvas');
      scratch.width = image.width;
      scratch.height = image.height;
      const context = scratch.getContext('2d');
      if (!context) throw new Error('no 2d context');
      context.drawImage(image, 0, 0);
      const size = Math.max(4, Math.round(12 * scale));
      const { data } = context.getImageData(
        px * scale - size / 2,
        py * scale - size / 2,
        size,
        size,
      );
      let max = 0;
      for (let i = 0; i < data.length; i += 4) {
        max = Math.max(max, data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      }
      return max;
    },
    {
      base64: screenshot.toString('base64'),
      px: x - box.x,
      py: y - box.y,
      cssWidth: box.width,
    },
  );
}

/** On phones the list sits behind a button. */
export async function openWorldList(page: Page) {
  const toggle = page.locator('[data-sidebar-toggle]');
  if (await toggle.isVisible()) await toggle.click();
}

export async function chooseWorld(page: Page, slug: string) {
  await openWorldList(page);
  await page.locator(`[data-world-link="${slug}"]`).click();
}
