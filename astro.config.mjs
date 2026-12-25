import { defineConfig } from 'astro/config';

export default defineConfig({
  // TODO: Placeholder until the real domain is chosen. Canonical URLs, hreflang, the sitemap and
  // social cards all use it. SITE_URL overrides it, e.g. for a preview deployment.
  site: process.env.SITE_URL ?? 'https://kartografya-40k.pages.dev',
  output: 'static',
  i18n: {
    defaultLocale: 'tr',
    locales: ['tr', 'en'],
    routing: {
      prefixDefaultLocale: true,
      // src/pages/index.astro owns the "/" -> "/tr/" redirect.
      redirectToDefaultLocale: false,
    },
  },
});
