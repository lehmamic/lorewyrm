import { type I18n, setupI18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { loadSharedMessages } from './load-messages';
import { loadWithFallback } from './load-with-fallback';
import type { Locale } from './locale';
import { LocaleContext } from './locale-context';
import { useLocale } from './locale-provider';

type LocaleScopeProps = {
  locale: Locale;
  fallback?: ReactNode;
  children: ReactNode;
};

export function LocaleScope({ locale, fallback = null, children }: LocaleScopeProps) {
  const { setLocale } = useLocale();
  const [loaded, setLoaded] = useState<{ locale: Locale; i18n: I18n } | null>(null);
  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  useEffect(() => {
    let active = true;
    void loadWithFallback(loadSharedMessages, locale).then(
      (messages) => active && setLoaded({ locale, i18n: setupI18n({ locale, messages: { [locale]: messages } }) }),
    );
    return () => {
      active = false;
    };
  }, [locale]);

  if (loaded?.locale !== locale) {
    return fallback;
  }
  return (
    <LocaleContext.Provider value={value}>
      <I18nProvider i18n={loaded.i18n}>
        <div key={locale} lang={locale}>
          {children}
        </div>
      </I18nProvider>
    </LocaleContext.Provider>
  );
}
