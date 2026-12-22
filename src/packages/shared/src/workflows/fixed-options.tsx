import { useLingui } from '@lingui/react/macro';

import { Checkbox } from '@lorewyrm/design-system';

import { ChoiceColumns } from './choices/choice-field.styled';
import { OptionBonus } from './option-bonus';
import { OptionRow } from './option-row.styled';
import type { StepOption } from './step-option';

export function FixedOptions({ options }: { options: StepOption[] }) {
  const { t } = useLingui();

  if (options.length === 0) {
    return null;
  }
  return (
    <ChoiceColumns role="group" aria-label={t`Already yours`}>
      {options.map((option) => {
        const origin = option.description;
        return (
          <OptionRow key={option.id}>
            <Checkbox label={option.label} description={t`From ${origin}`} checked disabled />
            <OptionBonus option={option} />
          </OptionRow>
        );
      })}
    </ChoiceColumns>
  );
}
