import { useLingui } from '@lingui/react/macro';

import { Field, Select } from '@lorewyrm/design-system';
import type { ChoiceState } from '@lorewyrm/plugin-api';

import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { assignNumber, numbersFor } from '../assign-numbers';
import { OptionGroups } from '../option-groups';
import { lockedReasonOf, optionView } from '../option-view';
import { useKeptPicks } from '../step-inputs';
import { targetNote } from '../target-note';
import { useOptionConfirmation } from '../use-option-confirmation';
import { ChoiceColumns } from './choice-field.styled';
import { hasScoreCards, ScoreCards, type ScoreTargets } from './score-cards';

const none = 'none';

type NumberTargetsProps = ScoreTargets & {
  choiceKey: string;
  label: string;
  state: ChoiceState | undefined;
  numbers: readonly number[];
  assign: Record<string, number>;
  isScore: boolean;
  format?: (value: number) => string;
  onChange: (assign: Record<string, number>) => void;
};

export function NumberTargets({
  choiceKey,
  label,
  state,
  numbers,
  assign,
  isScore,
  format = String,
  onChange,
  ...context
}: NumberTargetsProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const { ask, wrap } = useOptionConfirmation();
  const { targets, pack } = context;
  const picked = Object.keys(assign);
  const kept = useKeptPicks()(choiceKey);
  const views = targets.map((id) => optionView({ id }, { state, picked, kept }));
  const viewOf = (target: string) => views.find(({ id }) => id === target)!;

  const select = (target: string) => {
    const { status, confirm } = viewOf(target);
    const lockedReason = lockedReasonOf(status);
    return (
      <Select
        value={assign[target] === undefined ? none : String(assign[target])}
        options={[
          { value: none, label: t`Not assigned` },
          ...(lockedReason ? [] : numbersFor(numbers, assign, target)).map((value) => ({
            value: String(value),
            label: format(value),
          })),
        ]}
        onValueChange={(value) =>
          value === none
            ? onChange(assignNumber(assign, target, null))
            : ask(confirm, () => onChange(assignNumber(assign, target, Number(value))))
        }
      />
    );
  };
  const hasCards = isScore && hasScoreCards(pack, targets);

  return wrap(
    <OptionGroups options={views} label={label} picked={picked}>
      {(shown) =>
        hasCards ? (
          <ScoreCards
            {...context}
            targets={shown.map(({ id }) => id)}
            isAssigned={(target) => assign[target] !== undefined}
            noteOf={(target) => targetNote(viewOf(target))}
          >
            {select}
          </ScoreCards>
        ) : (
          <ChoiceColumns>
            {shown.map((view) => (
              <Field key={view.id} label={valueLabel(pack, view.id, localize)} description={targetNote(view)}>
                {select(view.id)}
              </Field>
            ))}
          </ChoiceColumns>
        )
      }
    </OptionGroups>,
  );
}
