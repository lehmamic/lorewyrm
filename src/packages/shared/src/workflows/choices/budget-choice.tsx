import { useLingui } from '@lingui/react/macro';

import { Field, NumberInput } from '@lorewyrm/design-system';
import { pickedIds } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { baseValue, type BudgetItem, highestValue, pointsFor, remainingPoints } from '../budget';
import { OptionGroups } from '../option-groups';
import { lockedReasonOf, targetView } from '../option-view';
import { useKeptPicks } from '../step-inputs';
import { targetNote } from '../target-note';
import { useOptionConfirmation } from '../use-option-confirmation';
import { ChoiceColumns, ChoiceHint } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';
import { useScoreBonuses } from './score-bonuses';
import { hasScoreCards, ScoreCards } from './score-cards';

export function BudgetChoice({
  choice,
  choiceKey,
  label: choiceLabel,
  selection,
  state,
  character,
  pack,
  sheet,
  bonuses = [],
  dispatch,
}: ChoiceProps<'budget'>) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();
  const spend = selection?.spend ?? {};
  const remaining = remainingPoints(choice, selection?.spend);
  const { budget } = choice;
  const { ask, wrap } = useOptionConfirmation();
  const tileBonuses = useScoreBonuses({ bonuses, character, pack, sheet, dispatch, ask });
  const picked = pickedIds(selection);
  const kept = useKeptPicks()(choiceKey);
  const views = choice.items.map(({ target }) => targetView(target, { state, picked, kept }));
  const viewOf = (target: string) => views.find(({ id }) => id === target)!;

  const rows = choice.items.map((item) => {
    const spent = spend[item.target] ?? 0;
    const base = baseValue(item, character.values[item.target] ?? item.min, spent);
    const value = Math.max(base, character.values[item.target] ?? item.min);
    const highest = highestValue(item);
    const min = value > highest ? value : base;
    let max = value;
    const isLocked = lockedReasonOf(viewOf(item.target).status) !== undefined;
    while (!isLocked && max < highest && pointsFor(item, base, max + 1) <= spent + remaining) {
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
    const { item, base, value, min, max } = rows.find((row) => row.item.target === target)!;
    const label = valueLabel(pack, target, localize);
    return (
      <NumberInput
        value={value}
        min={min}
        max={max}
        locale={locale}
        decrementLabel={t`Decrease ${label}`}
        incrementLabel={t`Increase ${label}`}
        onValueChange={(next) => {
          if (next !== null) {
            const confirm = pointsFor(item, base, next) > 0 ? viewOf(target).confirm : undefined;
            ask(confirm, () => change(item, next));
          }
        }}
      />
    );
  };
  const costOf = (target: string) => {
    const cost = spend[target] ?? 0;
    return t`Points spent: ${cost}`;
  };
  const targets = rows.map(({ item }) => item.target);
  const hasCards = hasScoreCards(pack, targets);

  return wrap(
    <>
      <ChoiceHint aria-live="polite">{t`${remaining} of ${budget} points left`}</ChoiceHint>
      {hasCards && tileBonuses.header}
      <OptionGroups options={views} label={choiceLabel} picked={picked}>
        {(shown) =>
          hasCards ? (
            <ScoreCards
              targets={shown.map(({ id }) => id)}
              character={character}
              pack={pack}
              sheet={sheet}
              baseOf={(target) => rows.find(({ item }) => item.target === target)!.value}
              noteOf={(target) => targetNote(viewOf(target), costOf(target))}
              recommendedOf={(target) => viewOf(target).recommended}
              bonuses={tileBonuses}
            >
              {input}
            </ScoreCards>
          ) : (
            <ChoiceColumns>
              {shown.map((view) => (
                <Field
                  key={view.id}
                  label={valueLabel(pack, view.id, localize)}
                  description={targetNote(view, costOf(view.id))}
                >
                  {input(view.id)}
                </Field>
              ))}
            </ChoiceColumns>
          )
        }
      </OptionGroups>
    </>,
  );
}
