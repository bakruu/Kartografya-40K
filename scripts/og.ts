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

/** The site's fonts, inlined as data URIs so the card renders exactly like the site. */
function inlineFontCss(pkg: string, files: readonly string[]): string {
  const dir = join(root, 'node_modules/@fontsource', pkg);
  return files
    .map((file) =>
      readFileSync(join(dir, file), 'utf8').replace(
        /url\(\.\/files\/([^)]+\.woff2)\) format\('woff2'\),\s*url\([^)]+\) format\('woff'\)/g,
        (_, font: string) =>
          `url(data:font/woff2;base64,${readFileSync(join(dir, 'files', font)).toString('base64')}) format('woff2')`,
      ),
    )
    .join('\n');
}

const fontCss = [
  inlineFontCss('cinzel', ['latin-700.css', 'latin-ext-700.css']),
  inlineFontCss('eb-garamond', [
    'latin-400.css',
    'latin-ext-400.css',
    'latin-400-italic.css',
    'latin-ext-400-italic.css',
  ]),
].join('\n');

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
    ${fontCss}
    * { box-sizing: border-box; margin: 0; }
    body { width: 1200px; height: 630px; overflow: hidden; position: relative; color: #e9dfc7;
      background: radial-gradient(ellipse at 30% 40%, #1a140e 0%, #070605 70%);
      font-family: "EB Garamond", Georgia, serif; }
    .border { position: absolute; inset: 22px; border: 2px solid #8a7444;
      box-shadow: inset 0 0 0 6px #070605, inset 0 0 0 7px rgb(214 178 94 / 0.35); }
    .border::before { content: ""; position: absolute; inset: -2px; background:
      linear-gradient(#d6b25e 0 0) top left / 40px 4px no-repeat, linear-gradient(#d6b25e 0 0) top left / 4px 40px no-repeat,
      linear-gradient(#d6b25e 0 0) top right / 40px 4px no-repeat, linear-gradient(#d6b25e 0 0) top right / 4px 40px no-repeat,
      linear-gradient(#d6b25e 0 0) bottom left / 40px 4px no-repeat, linear-gradient(#d6b25e 0 0) bottom left / 4px 40px no-repeat,
      linear-gradient(#d6b25e 0 0) bottom right / 40px 4px no-repeat, linear-gradient(#d6b25e 0 0) bottom right / 4px 40px no-repeat; }
    canvas { position: absolute; left: ${DISC.x - DISC.radius * 1.1}px; top: ${DISC.y - DISC.radius * 1.1}px; }
    .marker { position: absolute; width: 28px; height: 28px; margin: -14px 0 0 -14px; border-radius: 50%;
      background: radial-gradient(circle, #fff 0 18%, #f0d48a 32%, transparent 70%);
      box-shadow: 0 0 0 3px #070605, 0 0 0 6px #d2513c, 0 0 0 9px #070605, 0 0 0 11px #d2513c; }
    .text { position: absolute; left: 80px; top: 0; bottom: 0; width: 600px; display: flex;
      flex-direction: column; justify-content: center; gap: 18px; }
    .site { font-family: "Cinzel", serif; font-size: 26px; font-weight: 700; color: #d6b25e;
      letter-spacing: 0.16em; text-transform: uppercase; }
    h1 { font-family: "Cinzel", serif; font-weight: 700; font-size: ${title.length > 14 ? 68 : 96}px;
      line-height: 1.05; letter-spacing: 0.05em; text-transform: uppercase;
      background: linear-gradient(180deg, #f0d48a, #d6b25e 55%, #9c7a35); -webkit-background-clip: text; color: transparent; }
    .rule { width: 360px; height: 2px; background: linear-gradient(90deg, #8a7444, transparent); }
    .subtitle { font-size: 34px; line-height: 1.3; white-space: pre-line; font-style: italic; }
    .footer { position: absolute; left: 80px; right: 80px; bottom: 52px; font-size: 22px; color: #ab9f85;
      font-style: italic; }
  </style></head><body>
    <div class="border"></div>
    <canvas width="${DISC.radius * 2.2}" height="${DISC.radius * 2.2}"></canvas>${marker}
    <div class="text">
      ${world ? `<div class="site">${label('site.title')}</div>` : ''}
      <h1 lang="en">${escapeHtml(title)}</h1>
      <div class="rule"></div>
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
  await page.evaluate(() => document.fonts.ready);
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
