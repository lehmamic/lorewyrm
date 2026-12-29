import { useLocale } from '../i18n/locale-provider';

export function useLanguageNames(): (codes: readonly string[]) => string {
  const { locale } = useLocale();
  const names = new Intl.DisplayNames([locale], { type: 'language' });
  const nameOf = (code: string) => {
    try {
      return names.of(code) ?? code;
    } catch {
      return code;
    }
  };

  return (codes) => codes.map(nameOf).join(', ');
}
