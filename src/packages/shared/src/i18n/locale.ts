import type { PlatformStorage } from '../platform/platform';

export const Locale = {
  English: 'en' as Locale,
  German: 'de' as Locale,
};
export type Locale = 'en' | 'de';

export const localeNames: Record<Locale, string> = { de: 'Deutsch', en: 'English' };

export const locales = Object.keys(localeNames) as Locale[];

export const localeStorageKey = 'dm-tool-locale';

export function isLocale(value: string | null | undefined): value is Locale {
  return locales.some((locale) => locale === value);
}

export function readStoredLocale(storage: PlatformStorage): Locale | null {
  const stored = storage.get(localeStorageKey);
  return isLocale(stored) ? stored : null;
}

export function storeLocale(storage: PlatformStorage, locale: Locale) {
  storage.set(localeStorageKey, locale);
}

export function detectLocale(languages: readonly string[] = navigator.languages ?? [navigator.language]): Locale {
  return languages.map((language) => language.toLowerCase().split('-')[0]).find(isLocale) ?? Locale.English;
}

export function initialLocale(storage: PlatformStorage): Locale {
  return readStoredLocale(storage) ?? detectLocale();
}
