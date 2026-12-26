import { useLingui } from '@lingui/react/macro';

import { Text, TextColor, TextElement, VisuallyHidden } from '@lorewyrm/design-system';
import type { RolledDie, RollResult } from '@lorewyrm/plugin-api';

import { useRollLabels } from '../compendium/use-roll-labels';
import type { RolledDice } from './described-dice';
import { DroppedDie, RollTotal } from './roll-outcome-text.styled';

type RollOutcomeTextProps = {
  label: string;
  text: string;
  result: RolledDice & Partial<Pick<RollResult, 'outcome' | 'successes'>>;
};

function DroppedRoll({ value }: Pick<RolledDie, 'value'>) {
  const { t } = useLingui();

  return (
    <>
      {' '}
      <DroppedDie aria-hidden>({value})</DroppedDie>
      <VisuallyHidden>, {t`${value}, does not count`}</VisuallyHidden>
    </>
  );
}

export function RollOutcomeText({ label, text, result }: RollOutcomeTextProps) {
  const { outcomeLabel } = useRollLabels();
  const { total, dice, outcome, successes } = result;

  return (
    <Text>
      {label} {text}: <RollTotal>{total ?? successes ?? '\u2013'}</RollTotal>
      {(dice.length > 0 || outcome) && (
        <Text as={TextElement.Span} color={TextColor.Secondary}>
          {' \u00b7 '}
          {dice
            .filter(({ kept }) => kept)
            .map(({ value }) => value)
            .join(' + ')}
          {dice
            .filter(({ kept }) => !kept)
            .map(({ value }, index) => (
              <DroppedRoll key={index} value={value} />
            ))}
          {outcome && `${dice.length > 0 ? ' \u00b7 ' : ''}${outcomeLabel(outcome)}`}
        </Text>
      )}
    </Text>
  );
}
