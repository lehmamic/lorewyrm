import { useLingui } from '@lingui/react/macro';

import { Field, NumberInput } from '@lorewyrm/design-system';

import { useLocale } from '../../i18n/locale-provider';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { baseValue, type BudgetItem, highestValue, pointsFor, remainingPoints } from '../budget';
import { ChoiceColumns, ChoiceHint } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';
import { hasScoreCards, ScoreCards } from './score-cards';

export function BudgetChoice({
  choice,
  choiceKey,
  selection,
  character,
  pack,
  sheet,
  dispatch,
}: ChoiceProps<'budget'>) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();
  const spend = selection?.spend ?? {};
  const remaining = remainingPoints(choice, selection?.spend);
  const { budget } = choice;

  const rows = choice.items.map((item) => {
    const spent = spend[item.target] ?? 0;
    const base = baseValue(item, character.values[item.target] ?? item.min, spent);
    const value = Math.max(base, character.values[item.target] ?? item.min);
    const highest = highestValue(item);
    const min = value > highest ? value : base;
    let max = value;
    while (max < highest && pointsFor(item, base, max + 1) <= spent + remaining) {
      max += 1;
    }
    return { item, base, value, min, max };
  });

  const change = (target: BudgetItem, next: number) => {
    const values = Object.fromEntries(
      rows.map(({ item, value }) => [item.target, item.target === target.target ? next : value]),
    );
    const points = rows
      .map(({ item, base }) => [item.target, pointsFor(item, base, values[item.target]!)] as const)
      .filter(([, cost]) => cost !== 0);
    dispatch({
      type: 'choose',
      key: choiceKey,
      selection: points.length > 0 ? { spend: Object.fromEntries(points) } : null,
      values,
    });
  };

  const input = (target: string) => {
    const { item, value, min, max } = rows.find((row) => row.item.target === target)!;
    const label = valueLabel(pack, target, localize);
    return (
      <NumberInput
        value={value}
        min={min}
        max={max}
        locale={locale}
        decrementLabel={t`Decrease ${label}`}
        incrementLabel={t`Increase ${label}`}
        onValueChange={(next) => next !== null && change(item, next)}
      />
    );
  };
  const costOf = (target: string) => {
    const cost = spend[target] ?? 0;
    return t`Points spent: ${cost}`;
  };
  const targets = rows.map(({ item }) => item.target);

  return (
    <>
      <ChoiceHint aria-live="polite">{t`${remaining} of ${budget} points left`}</ChoiceHint>
      {hasScoreCards(pack, targets) ? (
        <ScoreCards
          targets={targets}
          character={character}
          pack={pack}
          sheet={sheet}
          isAssigned={() => true}
          hintOf={costOf}
        >
          {input}
        </ScoreCards>
      ) : (
        <ChoiceColumns>
          {targets.map((target) => (
            <Field key={target} label={valueLabel(pack, target, localize)} description={costOf(target)}>
              {input(target)}
            </Field>
          ))}
        </ChoiceColumns>
      )}
    </>
  );
}
