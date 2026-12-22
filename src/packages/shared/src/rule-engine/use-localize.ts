import { useCallback } from 'react';

import type { LocalizedText } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';

export type Localize = (text: LocalizedText) => string;

export function useLocalize(): Localize {
  const { locale } = useLocale();

  return useCallback((text) => text[locale] ?? text.en, [locale]);
}
