export const Locale = {
  English: 'en' as Locale,
  German: 'de' as Locale,
};
export type Locale = 'en' | 'de';

export const locales: Locale[] = [Locale.English, Locale.German];

export const localeStorageKey = 'dm-tool-locale';

function isLocale(value: string | null): value is Locale {
  return value === Locale.English || value === Locale.German;
}

export function readStoredLocale(): Locale | null {
  try {
    const stored = window.localStorage.getItem(localeStorageKey);
    return isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function storeLocale(locale: Locale) {
  try {
    window.localStorage.setItem(localeStorageKey, locale);
  } catch {
    return;
  }
}

export function detectLocale(languages: readonly string[] = navigator.languages ?? [navigator.language]): Locale {
  const preferred = languages.find((language) => /^(de|en)\b/i.test(language));
  return preferred?.toLowerCase().startsWith(Locale.German) ? Locale.German : Locale.English;
}

export function initialLocale(): Locale {
  return readStoredLocale() ?? detectLocale();
}
