import { useLingui } from '@lingui/react/macro';

import { Field, Select } from '@dm-tool/design-system';
import type { PluginPack } from '@dm-tool/system-api';

import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { assignNumber, numbersFor } from '../assign-numbers';
import { ChoiceColumns } from './choice-field.styled';

const none = 'none';

type NumberTargetsProps = {
  targets: readonly string[];
  numbers: readonly number[];
  assign: Record<string, number>;
  pack: PluginPack;
  format?: (value: number) => string;
  onChange: (assign: Record<string, number>) => void;
};

export function NumberTargets({ targets, numbers, assign, pack, format = String, onChange }: NumberTargetsProps) {
  const { t } = useLingui();
  const localize = useLocalize();

  return (
    <ChoiceColumns>
      {targets.map((target) => (
        <Field key={target} label={valueLabel(pack, target, localize)}>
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
        </Field>
      ))}
    </ChoiceColumns>
  );
}
