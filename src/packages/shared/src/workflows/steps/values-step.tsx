import { useLingui } from '@lingui/react/macro';

import { Field, NumberInput } from '@lorewyrm/design-system';

import { useLocale } from '../../i18n/locale-provider';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { ChoiceColumns } from '../choices/choice-field.styled';
import { valueError } from '../issues';
import type { StepProps } from './step-props';

export function ValuesStep({ step, state, issues, pack, dispatch }: StepProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();

  return (
    <ChoiceColumns>
      {(step.values ?? []).map((key) => {
        const definition = pack.values?.[key];
        const label = valueLabel(pack, key, localize);
        return (
          <Field key={key} label={label} error={valueError(issues, key)}>
            <NumberInput
              value={state.character.values[key] ?? null}
              min={definition?.min}
              max={definition?.max}
              locale={locale}
              decrementLabel={t`Decrease ${label}`}
              incrementLabel={t`Increase ${label}`}
              onValueChange={(value) => dispatch({ type: 'setValues', values: { [key]: value } })}
            />
          </Field>
        );
      })}
    </ChoiceColumns>
  );
}
