import { expect, type Page, test } from '@playwright/test';

const SITE = 'https://kartografya-40k.pages.dev';

async function head(page: Page) {
  return page.evaluate(() => {
    const attr = (selector: string, name: string) =>
      document.querySelector(selector)?.getAttribute(name) ?? null;
    return {
      title: document.title,
      description: attr('meta[name="description"]', 'content'),
      canonical: attr('link[rel="canonical"]', 'href'),
      alternates: Object.fromEntries(
        [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => [
          link.getAttribute('hreflang'),
          link.getAttribute('href'),
        ]),
      ),
      ogImage: attr('meta[property="og:image"]', 'content'),
      ogUrl: attr('meta[property="og:url"]', 'content'),
      ogLocale: attr('meta[property="og:locale"]', 'content'),
    };
  });
}

test.describe('world pages', () => {
  test('a Turkish world page has its content and metadata', async ({ page }) => {
    await page.goto('/tr/worlds/cadia/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
    await expect(page.locator('h1')).toHaveText('Cadia');
    await expect(page.locator('main')).toContainText('Kale Dünyası');
    await expect(page.locator('main')).toContainText('Segmentum Obscurus');
    await expect(page.locator('main')).toContainText('Konum yaklaşık, hayran tahminidir.');
    await expect(page.locator('footer')).toContainText('Games Workshop');

    const meta = await head(page);
    expect(meta.title).toBe('Cadia · Kartografya 40K');
    expect(meta.description).toMatch(/^Cadia, Eye of Terror/);
    expect(meta.description?.length).toBeLessThanOrEqual(155);
    expect(meta.canonical).toBe(`${SITE}/tr/worlds/cadia/`);
    expect(meta.alternates).toEqual({
      tr: `${SITE}/tr/worlds/cadia/`,
      en: `${SITE}/en/worlds/cadia/`,
      'x-default': `${SITE}/tr/worlds/cadia/`,
    });
    expect(meta.ogUrl).toBe(meta.canonical);
    expect(meta.ogImage).toBe(`${SITE}/og/tr/cadia.jpg`);
    expect(meta.ogLocale).toBe('tr_TR');
  });

  test('the social card image is served', async ({ page, request }) => {
    await page.goto('/en/worlds/baal/');
    const { ogImage } = await head(page);
    if (!ogImage) throw new Error('no og:image');
    const response = await request.get(new URL(ogImage).pathname);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('image/jpeg');
  });

  test('loads no JavaScript', async ({ page }) => {
    const scripts: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'script') scripts.push(request.url());
    });
    await page.goto('/en/worlds/terra/');
    await expect(page.locator('h1')).toHaveText('Terra');
    expect(scripts).toEqual([]);
  });

  test('"show on map" opens the map on that world', async ({ page }) => {
    await page.goto('/en/worlds/macragge/');
    await page.getByRole('link', { name: 'Show on map' }).click();
    await expect(page).toHaveURL(/\/en\/\?world=macragge$/);
    await expect(page.locator('[data-dossier="macragge"]')).toBeVisible();
  });

  test('the language link goes to the same world', async ({ page }) => {
    await page.goto('/en/worlds/mars/');
    await page.locator('[data-lang-switch]').click();
    await expect(page).toHaveURL(/\/tr\/worlds\/mars\/$/);
    await expect(page.locator('main')).toContainText('Dökümhane Dünyası');
  });

  test('the dossier panel links to the world page', async ({ page }) => {
    await page.goto('/tr/?world=baal');
    await page.locator('[data-dossier="baal"]').getByRole('link').click();
    await expect(page).toHaveURL(/\/tr\/worlds\/baal\/$/);
    await expect(page.locator('h1')).toHaveText('Baal');
  });
});

test.describe('map page metadata', () => {
  test('has canonical, hreflang and a social card', async ({ page }) => {
    await page.goto('/en/');
    const meta = await head(page);
    expect(meta.title).toBe('Kartografya 40K');
    expect(meta.description).toContain('Warhammer 40,000');
    expect(meta.canonical).toBe(`${SITE}/en/`);
    expect(meta.alternates).toEqual({
      tr: `${SITE}/tr/`,
      en: `${SITE}/en/`,
      'x-default': `${SITE}/tr/`,
    });
    expect(meta.ogImage).toBe(`${SITE}/og/en/index.jpg`);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the world list leads to world pages', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/tr/');
    await page.locator('[data-world-link="cadia"]').click();
    await expect(page).toHaveURL(/\/tr\/worlds\/cadia\/$/);
    await expect(page.locator('h1')).toHaveText('Cadia');
  });
});

test.describe('crawler files', () => {
  test('the sitemap lists every page in both languages', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.ok()).toBe(true);
    const xml = await response.text();
    for (const path of ['/tr/', '/en/', '/tr/worlds/cadia/', '/en/worlds/terra/']) {
      expect(xml).toContain(`<loc>${SITE}${path}</loc>`);
    }
    expect(xml.match(/<url>/g)).toHaveLength(12);
  });

  test('robots.txt points to the sitemap', async ({ request }) => {
    const text = await (await request.get('/robots.txt')).text();
    expect(text).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });
});
