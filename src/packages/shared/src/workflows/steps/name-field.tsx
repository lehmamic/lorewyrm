import { useLingui } from '@lingui/react/macro';

import { Field, Input } from '@lorewyrm/design-system';

import { nameError } from '../issues';
import type { StepProps } from './step-props';

const longestName = 120;

export function NameField({
  state,
  issues,
  nameInputRef,
  dispatch,
}: Pick<StepProps, 'state' | 'issues' | 'nameInputRef' | 'dispatch'>) {
  const { t } = useLingui();

  return (
    <Field
      label={t`Character name`}
      description={t`The character needs a name before you can finish.`}
      error={nameError(issues)}
    >
      <Input
        ref={nameInputRef}
        value={state.name}
        maxLength={longestName}
        autoComplete="off"
        onChange={(event) => dispatch({ type: 'rename', name: event.target.value })}
      />
    </Field>
  );
}
