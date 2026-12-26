import { useCallback } from 'react';

import { useLocale } from '../i18n/locale-provider';
import { writeNumber } from '../measures/read-numbers';
import { useMeasures } from '../measures/use-measures';
import type { EntryWeight } from './entry-details';

const unitOfLabel = /\(([^()]*)\)\s*$/;

export function useWeightText() {
  const { locale } = useLocale();
  const measures = useMeasures();

  return useCallback(
    ({ label, amount }: EntryWeight): string => {
      // Why: with three decimals "1.125" would be read as a number with a thousands separator.
      const value = String(Number(amount.toFixed(2)));
      const converted = measures.labelled({ label, value });
      const number = converted.label === label ? writeNumber(Number(value), locale) : converted.value;
      const unit = unitOfLabel.exec(converted.label)?.[1];
      return unit ? `${number} ${unit}` : number;
    },
    [locale, measures],
  );
}
