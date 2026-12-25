import { type Lang, languages } from '../i18n';

/** One page's address in every language. */
export type PagePaths = Record<Lang, string>;

export function mapPath(lang: Lang): string {
  return `/${lang}/`;
}

export function worldPath(lang: Lang, slug: string): string {
  return `/${lang}/worlds/${slug}/`;
}

export function ogImagePath(lang: Lang, slug: string | null): string {
  return `/og/${lang}/${slug ?? 'index'}.jpg`;
}

export function pathsFor(pathOf: (lang: Lang) => string): PagePaths {
  return Object.fromEntries(languages.map((lang) => [lang, pathOf(lang)])) as PagePaths;
}
