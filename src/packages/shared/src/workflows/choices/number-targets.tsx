import { useLingui } from '@lingui/react/macro';

import { Field, Select } from '@lorewyrm/design-system';

import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { assignNumber, numbersFor } from '../assign-numbers';
import { ChoiceColumns } from './choice-field.styled';
import { hasScoreCards, ScoreCards, type ScoreTargets } from './score-cards';

const none = 'none';

type NumberTargetsProps = ScoreTargets & {
  numbers: readonly number[];
  assign: Record<string, number>;
  isScore: boolean;
  format?: (value: number) => string;
  onChange: (assign: Record<string, number>) => void;
};

export function NumberTargets({ numbers, assign, isScore, format = String, onChange, ...context }: NumberTargetsProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const { targets, pack } = context;

  const select = (target: string) => (
    <Select
      value={assign[target] === undefined ? none : String(assign[target])}
      options={[
        { value: none, label: t`Not assigned` },
        ...numbersFor(numbers, assign, target).map((value) => ({
          value: String(value),
          label: format(value),
        })),
      ]}
      onValueChange={(value) => onChange(assignNumber(assign, target, value === none ? null : Number(value)))}
    />
  );

  if (isScore && hasScoreCards(pack, targets)) {
    return (
      <ScoreCards {...context} isAssigned={(target) => assign[target] !== undefined}>
        {select}
      </ScoreCards>
    );
  }
  return (
    <ChoiceColumns>
      {targets.map((target) => (
        <Field key={target} label={valueLabel(pack, target, localize)}>
          {select(target)}
        </Field>
      ))}
    </ChoiceColumns>
  );
}
