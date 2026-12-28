import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';

import { Button, DescriptionDetails, DescriptionItem, DescriptionList, DescriptionTerm } from '@lorewyrm/design-system';

import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { useDice } from '../dice-context';
import { targetView } from '../option-view';
import { useKeptPicks } from '../step-inputs';
import { useOptionConfirmation } from '../use-option-confirmation';
import { ChoiceActions, ChoiceHint } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';
import { NumberTargets } from './number-targets';
import { useScoreBonuses } from './score-bonuses';
import { hasScoreCards, ScoreCards } from './score-cards';

export function RollChoice({
  choice,
  choiceKey,
  label,
  selection,
  state,
  character,
  pack,
  sheet,
  bonuses = [],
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
  const { ask, wrap } = useOptionConfirmation();
  const base = { key: choiceKey, choice };
  const tileBonuses = useScoreBonuses({ base, bonuses, character, pack, sheet, dispatch, ask });
  const hasCards = hasScoreCards(pack, targets);
  const picked = Object.keys(assign);
  const kept = useKeptPicks()(choiceKey);
  const viewOf = (target: string) => targetView(target, { state, picked, kept });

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

  const isArranged = isFree && rolls.length > 0;
  const staticTiles = hasCards && !isArranged;

  return wrap(
    <>
      <ChoiceActions>
        <Button iconStart={<Dices aria-hidden />} onClick={roll}>
          {rolls.length > 0 ? t`Roll ${dice} again` : t`Roll ${dice}`}
        </Button>
        <ChoiceHint role="status">{rolls.length > 0 && t`Rolled: ${shownRolls}`}</ChoiceHint>
      </ChoiceActions>
      {staticTiles && (
        <>
          {tileBonuses.header}
          <ScoreCards
            targets={targets}
            character={character}
            pack={pack}
            sheet={sheet}
            recommendedOf={(target) => viewOf(target).recommended}
            bonuses={tileBonuses}
          />
        </>
      )}
      {isArranged && (
        <NumberTargets
          choiceKey={choiceKey}
          choice={choice}
          label={label}
          state={state}
          targets={targets}
          numbers={rolls}
          assign={assign}
          character={character}
          pack={pack}
          sheet={sheet}
          isScore
          bonuses={bonuses}
          dispatch={dispatch}
          onChange={(next) => save(rolls, next)}
        />
      )}
      {!hasCards && !isFree && rolls.length > 0 && (
        <DescriptionList>
          {targets.map((target) => (
            <DescriptionItem key={target}>
              <DescriptionTerm>{valueLabel(pack, target, localize)}</DescriptionTerm>
              <DescriptionDetails>{assign[target]}</DescriptionDetails>
            </DescriptionItem>
          ))}
        </DescriptionList>
      )}
    </>,
  );
}
