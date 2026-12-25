import en from './en.json';
import tr from './tr.json';

export const languages = ['tr', 'en'] as const;
export type Lang = (typeof languages)[number];

export type MessageKey = keyof typeof tr;

export const messages: Record<Lang, Record<MessageKey, string>> = { tr, en };

export function t(key: MessageKey, lang: Lang): string {
  return messages[lang][key];
}

/** Fills `{name}`-style placeholders in a translated string. */
export function format(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => values[name] ?? placeholder);
}

/** Open Graph locale codes. */
export const ogLocales: Record<Lang, string> = { tr: 'tr_TR', en: 'en_US' };
