import { toast } from '@lorewyrm/design-system';
import type { RollDescription } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { localizeDice } from '../loot/dice-expression';
import { rollableDice, rollDescribed } from './described-dice';
import { RollOutcomeText } from './roll-outcome-text';

const toastId = 'described-roll';
const duration = 8000;

export function useShowRoll(): (roll: RollDescription, label: string) => void {
  const { locale } = useLocale();

  return (roll, label) => {
    const expression = rollableDice(roll);
    if (expression === null) {
      return;
    }
    const text = localizeDice(expression, locale);
    toast({ id: toastId, duration, title: <RollOutcomeText label={label} text={text} result={rollDescribed(roll)} /> });
  };
}
