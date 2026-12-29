import { useLingui } from '@lingui/react/macro';

import { useLocale } from '../i18n/locale-provider';
import { type DiceExpression, formatAverage, formatDice } from './dice-expression';

export function useDiceDescription() {
  const { t } = useLingui();
  const { locale } = useLocale();

  return (dice: DiceExpression | null) => {
    if (!dice) {
      return null;
    }
    const expression = formatDice(dice, locale);
    const average = formatAverage(dice, locale);
    return t`${expression}, average ${average}`;
  };
}
