import { type Messages, setupI18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { usePlatform } from '../platform/platform-context';
import { type LoadMessages, loadSharedMessages } from './load-messages';
import { initialLocale, Locale, storeLocale } from './locale';

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

type LocaleProviderProps = {
  children: ReactNode;
  initial?: Locale;
  loadMessages?: LoadMessages;
};

async function loadWithFallback(load: LoadMessages, locale: Locale): Promise<Messages> {
  try {
    return await load(locale);
  } catch (error) {
    console.error(`Could not load the messages for ${locale}`, error);
  }

  if (locale === Locale.English) {
    return {};
  }

  try {
    return await load(Locale.English);
  } catch (error) {
    console.error(`Could not load the messages for ${Locale.English}`, error);
    return {};
  }
}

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
