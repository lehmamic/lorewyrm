import type { PlatformStorage } from '../platform/platform';

export const Locale = {
  English: 'en' as Locale,
  German: 'de' as Locale,
};
export type Locale = 'en' | 'de';

export const locales: Locale[] = [Locale.English, Locale.German];

export const localeStorageKey = 'dm-tool-locale';

export function isLocale(value: string | null): value is Locale {
  return value === Locale.English || value === Locale.German;
}

export function readStoredLocale(storage: PlatformStorage): Locale | null {
  const stored = storage.get(localeStorageKey);
  return isLocale(stored) ? stored : null;
}

export function storeLocale(storage: PlatformStorage, locale: Locale) {
  storage.set(localeStorageKey, locale);
}

export function detectLocale(languages: readonly string[] = navigator.languages ?? [navigator.language]): Locale {
  const preferred = languages.find((language) => /^(de|en)\b/i.test(language));
  return preferred?.toLowerCase().startsWith(Locale.German) ? Locale.German : Locale.English;
}

export function initialLocale(storage: PlatformStorage): Locale {
  return readStoredLocale(storage) ?? detectLocale();
}
