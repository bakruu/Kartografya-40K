import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { mapPath, pathsFor, worldPath } from '../seo/paths';
import { buildSitemap } from '../seo/sitemap';

export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('Set `site` in astro.config.mjs to build the sitemap.');
  const slugs = [...new Set((await getCollection('worlds')).map(({ data }) => data.slug))].sort();
  const pages = [
    pathsFor(mapPath),
    ...slugs.map((slug) => pathsFor((lang) => worldPath(lang, slug))),
  ];
  return new Response(buildSitemap(pages, site), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
