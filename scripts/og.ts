// Draws the 1200x630 social cards in public/og/<lang>/. Run `pnpm og` after adding a world or
// changing a name, classification, segmentum or position; the cards are committed to the repo.
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { parse } from 'yaml';

const root = process.cwd();
const langs = ['tr', 'en'] as const;
type Lang = (typeof langs)[number];

const messages = Object.fromEntries(
  langs.map((lang) => [
    lang,
    JSON.parse(readFileSync(join(root, 'src/i18n', `${lang}.json`), 'utf8')) as Record<
      string,
      string
    >,
  ]),
) as Record<Lang, Record<string, string>>;

interface World {
  slug: string;
  lang: Lang;
  name: string;
  classification: string;
  segmentum: string;
  position: { x: number; z: number };
}

const worldsDir = join(root, 'src/content/worlds');
const worlds: World[] = readdirSync(worldsDir)
  .filter((file) => file.endsWith('.md'))
  .map((file) => {
    const frontmatter = readFileSync(join(worldsDir, file), 'utf8').match(
      /^---\r?\n([\s\S]*?)\r?\n---/,
    );
    if (!frontmatter?.[1]) throw new Error(`${file} has no frontmatter`);
    return parse(frontmatter[1]) as World;
  });

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Galaxy disc on the right of the card. Galactic units: radius 50, +X east, +Z south.
const DISC = { x: 900, y: 315, radius: 250 };

// A flat, top-down take on the map's galaxy: the same four logarithmic arms as
// src/map/layers/galaxy.ts, drawn as soft glows and seeded stars so every run is identical.
// Wrapped in a block: every card reuses one page, whose global scope outlives setContent.
const drawGalaxyScript = `{
  const canvas = document.querySelector('canvas');
  const c = canvas.getContext('2d');
  const R = ${DISC.radius}, cx = canvas.width / 2, cy = canvas.height / 2;
  const ARMS = 4, TWIST = 2.4, SCALE = 8;
  let seed = 40000;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const gauss = () => (random() + random() + random() - 1.5) / 1.5;
  const toScreen = (r, angle) => [cx + (r / 50) * R * Math.cos(angle), cy + (r / 50) * R * Math.sin(angle)];
  c.globalCompositeOperation = 'lighter';
  const halo = c.createRadialGradient(cx, cy, 0, cx, cy, R);
  halo.addColorStop(0, 'rgba(255,205,150,0.9)');
  halo.addColorStop(0.12, 'rgba(200,150,170,0.35)');
  halo.addColorStop(0.5, 'rgba(70,70,150,0.18)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = halo; c.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 900; i++) {
    const r = 50 * Math.pow(random(), 1.2);
    const arm = Math.floor(random() * ARMS);
    const angle = arm * 2 * Math.PI / ARMS + TWIST * Math.log(1 + r / SCALE) + gauss() * 0.25;
    const [x, y] = toScreen(r, angle);
    const glow = c.createRadialGradient(x, y, 0, x, y, 16);
    glow.addColorStop(0, 'rgba(150,115,200,0.09)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow; c.fillRect(x - 16, y - 16, 32, 32);
  }
  for (let i = 0; i < 2600; i++) {
    const r = 50 * Math.pow(random(), 1.5);
    const onArm = random() < 0.75;
    const angle = onArm
      ? Math.floor(random() * ARMS) * 2 * Math.PI / ARMS + TWIST * Math.log(1 + r / SCALE) + gauss() * 0.32
      : random() * 2 * Math.PI;
    const [x, y] = toScreen(r, angle);
    const b = 0.35 + 0.65 * random();
    c.fillStyle = 'rgba(' + Math.round(220 * b + 35) + ',' + Math.round(215 * b + 20) + ',255,' + b + ')';
    c.fillRect(x, y, random() < 0.1 ? 2 : 1.2, random() < 0.1 ? 2 : 1.2);
  }
}`;

function card(lang: Lang, title: string, subtitle: string, world?: World): string {
  const text = messages[lang];
  const label = (key: string) => escapeHtml(text[key] ?? key);
  const marker = world
    ? `<div class="marker" style="left:${DISC.x + (world.position.x / 50) * DISC.radius}px;top:${
        DISC.y + (world.position.z / 50) * DISC.radius
      }px"></div>`
    : '';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; }
    body { width: 1200px; height: 630px; overflow: hidden; background: #05060b; color: #e8e6df;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; position: relative; }
    canvas { position: absolute; left: ${DISC.x - DISC.radius * 1.1}px; top: ${DISC.y - DISC.radius * 1.1}px; }
    .marker { position: absolute; width: 26px; height: 26px; margin: -13px 0 0 -13px; border-radius: 50%;
      background: radial-gradient(circle, #fff 0 18%, #ffd27a 30%, transparent 70%);
      box-shadow: 0 0 0 3px #05060b, 0 0 0 6px #fff; }
    .text { position: absolute; left: 72px; top: 0; bottom: 0; width: 600px; display: flex;
      flex-direction: column; justify-content: center; gap: 20px; }
    .site { font-size: 30px; font-weight: 600; color: #a5a39b; letter-spacing: 0.02em; }
    h1 { font-size: ${title.length > 14 ? 76 : 104}px; line-height: 1; color: #ffd27a; }
    .subtitle { font-size: 34px; line-height: 1.3; white-space: pre-line; }
    .footer { position: absolute; left: 72px; right: 72px; bottom: 44px; font-size: 22px; color: #a5a39b; }
  </style></head><body>
    <canvas width="${DISC.radius * 2.2}" height="${DISC.radius * 2.2}"></canvas>${marker}
    <div class="text">
      ${world ? `<div class="site">${label('site.title')}</div>` : ''}
      <h1>${escapeHtml(title)}</h1>
      <div class="subtitle">${escapeHtml(subtitle)}</div>
    </div>
    <div class="footer">${label('og.unofficial')} · ${label('og.approximate')}</div>
    <script>${drawGalaxyScript}</script>
  </body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
let count = 0;

async function draw(lang: Lang, name: string, html: string) {
  const dir = join(root, 'public/og', lang);
  mkdirSync(dir, { recursive: true });
  await page.setContent(html);
  await page.screenshot({ path: join(dir, `${name}.jpg`), type: 'jpeg', quality: 85 });
  count += 1;
}

for (const lang of langs) {
  const text = messages[lang];
  await draw(lang, 'index', card(lang, text['site.title'] ?? '', text['site.description'] ?? ''));
}

for (const world of worlds) {
  const text = messages[world.lang];
  const subtitle = `${text[`classification.${world.classification}`]}\n${text[`segmentum.${world.segmentum}`]}`;
  await draw(world.lang, world.slug, card(world.lang, world.name, subtitle, world));
}

await browser.close();
console.log(`Drew ${count} social cards in public/og/.`);
