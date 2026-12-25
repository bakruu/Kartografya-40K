import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { format } from '../../src/i18n';
import { excerpt } from '../../src/seo/excerpt';
import { mapPath, ogImagePath, pathsFor, worldPath } from '../../src/seo/paths';
import { buildSitemap } from '../../src/seo/sitemap';

describe('excerpt', () => {
  it('keeps short text as it is, without Markdown', () => {
    expect(excerpt('  A **short**\n\nsummary.  ')).toBe('A short summary.');
  });

  it('cuts long text at a word boundary and marks the cut', () => {
    const text = 'word '.repeat(100);
    const result = excerpt(text, 40);
    expect(result.length).toBeLessThanOrEqual(40);
    expect(result.endsWith('word…')).toBe(true);
  });

  it('keeps link text and drops the address', () => {
    expect(excerpt('See [Cadia](https://example.com) now')).toBe('See Cadia now');
  });
});

describe('buildSitemap', () => {
  const site = new URL('https://example.com');
  const xml = buildSitemap([pathsFor(mapPath), pathsFor((lang) => worldPath(lang, 'cadia'))], site);

  it('lists every page in every language', () => {
    for (const loc of [
      'https://example.com/tr/',
      'https://example.com/en/',
      'https://example.com/tr/worlds/cadia/',
      'https://example.com/en/worlds/cadia/',
    ]) {
      expect(xml).toContain(`<loc>${loc}</loc>`);
    }
    expect(xml.match(/<url>/g)).toHaveLength(4);
  });

  it('links each page to its other languages and to the Turkish default', () => {
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="en" href="https://example.com/en/worlds/cadia/"/>',
    );
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/tr/worlds/cadia/"/>',
    );
  });
});

describe('format', () => {
  it('fills placeholders and leaves unknown ones alone', () => {
    expect(format('{name} at {place}', { name: 'Cadia' })).toBe('Cadia at {place}');
  });
});

describe('social cards', () => {
  const worldsDir = join(process.cwd(), 'src/content/worlds');
  const worlds = readdirSync(worldsDir)
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const frontmatter = readFileSync(join(worldsDir, file), 'utf8').match(
        /^---\r?\n([\s\S]*?)\r?\n---/,
      );
      return parse(frontmatter?.[1] ?? '') as { slug: string; lang: 'tr' | 'en' };
    });

  it.each([...(['tr', 'en'] as const).map((lang) => ({ lang, slug: null })), ...worlds])(
    'exists for $lang/$slug (run `pnpm og` if this fails)',
    ({ lang, slug }) => {
      expect(existsSync(join(process.cwd(), 'public', ogImagePath(lang, slug)))).toBe(true);
    },
  );
});
