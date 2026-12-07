/** Interface languages. Korean is what the player learns, so it is never translated. */
export type Language = 'ru' | 'en';

export const DEFAULT_LANGUAGE: Language = 'ru';

export const LANGUAGES: readonly { id: Language; short: string; native: string }[] = [
  { id: 'ru', short: 'RU', native: 'Русский' },
  { id: 'en', short: 'EN', native: 'English' },
];

/** A text written in every interface language. */
export type Localized = Readonly<Record<Language, string>>;

/** Russian plural form for `count`: [one, few, many], e.g. ['место', 'места', 'мест']. */
export function pluralRu(count: number, forms: readonly [string, string, string]): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}
