import { useCallback, useContext, useMemo } from 'react';

import type { Locale } from '../i18n/locale';
import { isLocale } from '../i18n/locale';
import { useLocale } from '../i18n/locale-provider';
import { UserPreferencesContext } from '../preferences/user-preferences-context';
import { convertLabelled, type Labelled } from './convert-labelled';
import { convertText } from './convert-text';
import { defaultMeasurementSystem, type MeasurementSystem } from './measurement-system';

export type Measures = {
  system: MeasurementSystem;
  text: (text: string, language?: string) => string;
  labelled: (labelled: Labelled) => Labelled;
};

function languageOf(language: string | undefined, fallback: Locale): Locale {
  const base = language?.toLowerCase().split('-')[0];
  return isLocale(base) ? base : fallback;
}

export function useMeasures(): Measures {
  const { locale } = useLocale();
  const system = useContext(UserPreferencesContext)?.measurementSystem ?? defaultMeasurementSystem(locale);
  const text = useCallback(
    (source: string, language?: string) => convertText(source, { system, language: languageOf(language, locale) }),
    [locale, system],
  );
  const labelled = useCallback(
    (source: Labelled) => convertLabelled(source, { system, language: locale }),
    [locale, system],
  );

  return useMemo(() => ({ system, text, labelled }), [labelled, system, text]);
}
