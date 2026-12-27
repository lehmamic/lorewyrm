import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';

import { Button, DescriptionDetails, DescriptionItem, DescriptionList, DescriptionTerm } from '@lorewyrm/design-system';

import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { useDice } from '../dice-context';
import { ChoiceActions, ChoiceHint } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';
import { NumberTargets } from './number-targets';

export function RollChoice({
  choice,
  choiceKey,
  label,
  selection,
  state,
  character,
  pack,
  sheet,
  dispatch,
}: ChoiceProps<'roll'>) {
  const { t } = useLingui();
  const localize = useLocalize();
  const rollDice = useDice();
  const { dice, targets } = choice;
  const isFree = choice.arrange === 'free';
  const rolls = selection?.rolls ?? [];
  const assign = selection?.assign ?? {};
  const shownRolls = rolls.join(', ');

  const save = (nextRolls: number[], nextAssign: Record<string, number>) =>
    dispatch({
      type: 'choose',
      key: choiceKey,
      selection: { rolls: nextRolls, assign: nextAssign },
      values: nextAssign,
    });

  const roll = () => {
    const results = targets.flatMap(() => rollDice(dice) ?? []);
    if (results.length < targets.length) {
      return;
    }
    save(results, isFree ? {} : Object.fromEntries(targets.map((target, index) => [target, results[index]!])));
  };

  return (
    <>
      <ChoiceActions>
        <Button iconStart={<Dices aria-hidden />} onClick={roll}>
          {rolls.length > 0 ? t`Roll ${dice} again` : t`Roll ${dice}`}
        </Button>
        <ChoiceHint role="status">{rolls.length > 0 && t`Rolled: ${shownRolls}`}</ChoiceHint>
      </ChoiceActions>
      {rolls.length > 0 &&
        (isFree ? (
          <NumberTargets
            choiceKey={choiceKey}
            label={label}
            state={state}
            targets={targets}
            numbers={rolls}
            assign={assign}
            character={character}
            pack={pack}
            sheet={sheet}
            isScore
            onChange={(next) => save(rolls, next)}
          />
        ) : (
          <DescriptionList>
            {targets.map((target) => (
              <DescriptionItem key={target}>
                <DescriptionTerm>{valueLabel(pack, target, localize)}</DescriptionTerm>
                <DescriptionDetails>{assign[target]}</DescriptionDetails>
              </DescriptionItem>
            ))}
          </DescriptionList>
        ))}
    </>
  );
}
