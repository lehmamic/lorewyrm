export const languages = ['de', 'en'] as const;
export type Language = (typeof languages)[number];

const names: Record<Language, string> = { de: 'German', en: 'English' };
const isLanguage = (code: string): code is Language => (languages as readonly string[]).includes(code);

export function parseLanguage(code: string): Language {
  if (!isLanguage(code)) {
    throw new Error(`The language "${code}" is not supported. Use --language ${languages.join(' or ')}.`);
  }
  return code;
}

export function languageOfLocale(locale: string | null): Language {
  const code = locale?.split('-')[0] ?? '';
  return isLanguage(code) ? code : 'en';
}

export function describeLanguage(language: Language): string {
  return `${names[language]} (${language})`;
}
