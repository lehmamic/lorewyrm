import { useCallback } from 'react';

import { useLocale } from './locale-provider';

// The name of a language in the language of the reader, or its code when the browser knows none.
export function useLanguageName(): (code: string) => string {
  const { locale } = useLocale();

  return useCallback(
    (code) => {
      try {
        return new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code;
      } catch {
        return code;
      }
    },
    [locale],
  );
}
