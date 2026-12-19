import { type Messages, setupI18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { usePlatform } from '../platform/platform-context';
import { type LoadMessages, loadSharedMessages } from './load-messages';
import { loadWithFallback } from './load-with-fallback';
import { initialLocale, type Locale, storeLocale } from './locale';
import { LocaleContext, type LocaleContextValue } from './locale-context';

type LocaleProviderProps = {
  children: ReactNode;
  initial?: Locale;
  loadMessages?: LoadMessages;
};

export function LocaleProvider({ children, initial, loadMessages }: LocaleProviderProps) {
  const { storage } = usePlatform();
  const [i18n] = useState(() => setupI18n());
  const [locale, setLocaleState] = useState<Locale>(() => initial ?? initialLocale(storage));
  const [activeLocale, setActiveLocale] = useState<Locale | null>(null);

  useEffect(() => {
    let cancelled = false;

    const activate = (messages: Messages) => {
      if (cancelled) {
        return;
      }

      i18n.loadAndActivate({ locale, messages });
      document.documentElement.lang = locale;
      setActiveLocale(locale);
    };

    Promise.all([
      loadWithFallback(loadSharedMessages, locale),
      loadMessages ? loadWithFallback(loadMessages, locale) : {},
    ])
      .then(([shared, app]) => activate({ ...shared, ...app }))
      .catch((error: unknown) => console.error('Failed to load messages', error));

    return () => {
      cancelled = true;
    };
  }, [i18n, locale, loadMessages]);

  const setLocale = useCallback(
    (next: Locale) => {
      storeLocale(storage, next);
      setLocaleState(next);
    },
    [storage],
  );

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  if (!activeLocale) {
    return null;
  }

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
