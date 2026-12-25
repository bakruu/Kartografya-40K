import { languages } from '../i18n';
import type { PagePaths } from './paths';

const escapeXml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** One <url> per page and language, each listing its other languages as alternates. */
export function buildSitemap(pages: readonly PagePaths[], site: URL): string {
  const absolute = (path: string) => escapeXml(new URL(path, site).href);
  const urls = pages.flatMap((paths) => {
    const alternates = [
      ...languages.map(
        (lang) =>
          `    <xhtml:link rel="alternate" hreflang="${lang}" href="${absolute(paths[lang])}"/>`,
      ),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${absolute(paths.tr)}"/>`,
    ].join('\n');
    return languages.map(
      (lang) => `  <url>\n    <loc>${absolute(paths[lang])}</loc>\n${alternates}\n  </url>`,
    );
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
