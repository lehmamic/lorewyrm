import type { ComponentProps, ComponentType, ReactNode } from 'react';

import type { RollDescription } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { localizeDice } from '../loot/dice-expression';
import { useCanRoll } from './can-roll-context';
import { rollableDice } from './described-dice';
import { RollButton } from './roll-button';
import { useShowRoll } from './use-show-roll';

type DescribedRollProps = {
  roll: RollDescription;
  label: string;
  shown: string;
  as?: ComponentType<ComponentProps<typeof RollButton>>;
  nameDice?: (dice: string) => string;
  fallback: ReactNode;
};

export function DescribedRoll(props: DescribedRollProps) {
  const { roll, label, shown, as: Button = RollButton, nameDice = (dice: string) => dice, fallback } = props;
  const { locale } = useLocale();
  const showRoll = useShowRoll();
  const canRoll = useCanRoll();
  const dice = rollableDice(roll);

  if (dice === null || !canRoll) {
    return fallback;
  }
  const text = localizeDice(shown, locale);
  const expression = localizeDice(nameDice(dice), locale);

  return (
    <Button
      label={label}
      text={text}
      expression={text.includes(expression) ? text : expression}
      onRoll={() => showRoll(roll, label)}
    />
  );
}
