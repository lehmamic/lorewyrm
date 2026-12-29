import { setupI18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { type ReactNode, useMemo } from 'react';

import type { Locale } from './locale';
import { LocaleContext } from './locale-context';
import { useLocale } from './locale-provider';
import { sharedCatalogs } from './message-catalogs';

type LocaleScopeProps = {
  locale: Locale;
  children: ReactNode;
};

export function LocaleScope({ locale, children }: LocaleScopeProps) {
  const { setLocale } = useLocale();
  const i18n = useMemo(() => setupI18n({ locale, messages: { [locale]: sharedCatalogs[locale] } }), [locale]);
  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  return (
    <LocaleContext.Provider value={value}>
      <I18nProvider key={locale} i18n={i18n}>
        <div lang={locale}>{children}</div>
      </I18nProvider>
    </LocaleContext.Provider>
  );
}
