import { useLingui } from '@lingui/react/macro';

import { Field, Input, Select, Textarea } from '@lorewyrm/design-system';
import type { WorkflowField } from '@lorewyrm/plugin-api';

import { useLocalize } from '../../rule-engine/use-localize';
import { NameField } from './name-field';
import type { StepProps } from './step-props';

const notChosen = '-';
const textRows = 4;

type DetailInputProps = { field: WorkflowField; text: string; onChange: (text: string) => void };

function DetailInput({ field, text, onChange }: DetailInputProps) {
  const { t } = useLingui();
  const localize = useLocalize();

  if (field.options) {
    return (
      <Select
        value={text || notChosen}
        options={[
          { value: notChosen, label: t`Not chosen` },
          ...field.options.map((option) => ({ value: option.id, label: localize(option.label) })),
        ]}
        onValueChange={(value) => onChange(value === notChosen ? '' : value)}
      />
    );
  }
  if (field.multiline) {
    return (
      <Textarea
        autoResize
        minRows={textRows}
        value={text}
        maxLength={field.maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  return (
    <Input
      value={text}
      maxLength={field.maxLength}
      autoComplete="off"
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function TextStep({ step, state, issues, asksForName, dispatch }: StepProps) {
  const localize = useLocalize();
  const details = (state.character.data?.details ?? {}) as Record<string, unknown>;

  return (
    <>
      {asksForName && <NameField state={state} issues={issues} dispatch={dispatch} />}
      {(step.fields ?? []).map((field) => {
        const text = details[field.id];
        return (
          <Field key={field.id} label={localize(field.label)}>
            <DetailInput
              field={field}
              text={typeof text === 'string' ? text : ''}
              onChange={(next) => dispatch({ type: 'setDetail', field: field.id, text: next })}
            />
          </Field>
        );
      })}
    </>
  );
}
