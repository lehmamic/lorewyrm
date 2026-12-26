import { useLingui } from '@lingui/react/macro';

import { Input, Select, Textarea } from '@lorewyrm/design-system';
import type { WorkflowFieldOption } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';

const notChosen = '-';
const textRows = 4;

type DetailInputProps = {
  field: { isLong: boolean; options?: WorkflowFieldOption[]; maxLength?: number };
  text: string;
  cutsAtMaximum?: boolean;
  onChange: (text: string) => void;
};

export function DetailInput({ field, text, cutsAtMaximum = false, onChange }: DetailInputProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const maxLength = cutsAtMaximum ? field.maxLength : undefined;

  if (field.options) {
    const options = field.options.map((option) => ({ value: option.id, label: localize(option.label) }));
    const isUnknown = text !== '' && !field.options.some(({ id }) => id === text);
    return (
      <Select
        value={text || notChosen}
        options={[
          { value: notChosen, label: t`Not chosen` },
          ...options,
          ...(isUnknown ? [{ value: text, label: text }] : []),
        ]}
        onValueChange={(value) => onChange(value === notChosen ? '' : value)}
      />
    );
  }
  if (field.isLong) {
    return (
      <Textarea
        autoResize
        minRows={textRows}
        value={text}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  return (
    <Input value={text} maxLength={maxLength} autoComplete="off" onChange={(event) => onChange(event.target.value)} />
  );
}
