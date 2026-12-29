import { setupI18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { usePlatform } from '../platform/platform-context';
import { initialLocale, Locale, storeLocale } from './locale';
import { LocaleContext, type LocaleContextValue } from './locale-context';
import { type MessageCatalogs, sharedCatalogs } from './message-catalogs';

type LocaleProviderProps = {
  children: ReactNode;
  initial?: Locale;
  appCatalogs?: MessageCatalogs;
};

export function LocaleProvider({ children, initial, appCatalogs }: LocaleProviderProps) {
  const { storage } = usePlatform();
  const [locale, setLocaleState] = useState<Locale>(() => initial ?? initialLocale(storage));
  const [i18n] = useState(() =>
    setupI18n({
      locale,
      messages: {
        [Locale.English]: { ...sharedCatalogs.en, ...appCatalogs?.en },
        [Locale.German]: { ...sharedCatalogs.de, ...appCatalogs?.de },
      },
    }),
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback(
    (next: Locale) => {
      storeLocale(storage, next);
      if (i18n.locale !== next) {
        i18n.activate(next);
      }
      setLocaleState(next);
    },
    [i18n, storage],
  );

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  return (
    <LocaleContext.Provider value={value}>
      <I18nProvider i18n={i18n}>{children}</I18nProvider>
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);

  if (!context) {
    throw new Error('useLocale must be used inside a LocaleProvider');
  }

  return context;
}
