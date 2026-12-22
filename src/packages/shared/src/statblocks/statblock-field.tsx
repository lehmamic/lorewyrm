import { useLingui } from '@lingui/react/macro';
import { RotateCcw } from 'lucide-react';

import {
  Badge,
  Button,
  ButtonVariant,
  ControlSize,
  Field,
  Input,
  NumberInput,
  Select,
  Tone,
} from '@lorewyrm/design-system';
import type { StatblockData, StatblockField as FieldDefinition, StatblockSuggestion } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { MarkdownInput } from '../markdown/markdown-input';
import { useLocalize } from '../rule-engine/use-localize';
import type { StatblockValue } from './statblock-data';
import { FieldCell, FieldChange } from './statblock-field.styled';
import { StatblockRowsField } from './statblock-rows-field';
import { StatblockScoresField } from './statblock-scores-field';

export type StatblockFieldProps = {
  field: FieldDefinition;
  data: StatblockData;
  base: StatblockData | null;
  isChanged: boolean;
  suggestions?: Readonly<Record<string, StatblockSuggestion>>;
  onChange: (id: string, value: StatblockValue | null) => void;
  onReset: () => void;
};

const wideWidgets: readonly FieldDefinition['widget'][] = ['markdown', 'rows', 'scores'];

export function StatblockField({ field, data, base, isChanged, suggestions, onChange, onReset }: StatblockFieldProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const label = localize(field.label);
  const inherited = base?.[field.id];
  const option = field.options?.find(({ id }) => id === inherited);
  const baseText = option
    ? localize(option.label)
    : typeof inherited === 'number' || (typeof inherited === 'string' && field.widget !== 'markdown')
      ? String(inherited)
      : '';

  return (
    <FieldCell data-wide={wideWidgets.includes(field.widget) || undefined}>
      <FieldControl field={field} label={label} data={data} suggestions={suggestions} onChange={onChange} />
      {isChanged && (
        <FieldChange>
          <Badge tone={Tone.Accent}>{baseText ? t`Changed, base: ${baseText}` : t`Changed`}</Badge>
          <Button
            size={ControlSize.Small}
            variant={ButtonVariant.Ghost}
            iconStart={<RotateCcw aria-hidden />}
            aria-label={t`Reset ${label} to the base`}
            onClick={onReset}
          >
            {t`Reset`}
          </Button>
        </FieldChange>
      )}
    </FieldCell>
  );
}

type FieldControlProps = Pick<StatblockFieldProps, 'field' | 'data' | 'suggestions' | 'onChange'> & { label: string };

function FieldControl({ field, label, data, suggestions, onChange }: FieldControlProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();
  const value = data[field.id];
  const text = typeof value === 'string' ? value : '';
  const placeholder = field.placeholder && localize(field.placeholder);
  const set = (next: StatblockValue | null) => onChange(field.id, next);

  switch (field.widget) {
    case 'number':
      return (
        <Field label={label}>
          <NumberInput
            value={typeof value === 'number' ? value : null}
            onValueChange={(next) => set(next === null ? null : Math.round(next))}
            min={field.min}
            max={field.max}
            locale={locale}
            placeholder={placeholder}
            decrementLabel={t`Decrease ${label}`}
            incrementLabel={t`Increase ${label}`}
          />
        </Field>
      );
    case 'select':
      return (
        <Field label={label}>
          <Select
            options={(field.options ?? []).map((option) => ({ value: option.id, label: localize(option.label) }))}
            value={text}
            onValueChange={set}
            placeholder={t`Not set`}
          />
        </Field>
      );
    case 'markdown':
      return (
        <Field label={label}>
          <MarkdownInput value={text} onChange={set} placeholder={placeholder} />
        </Field>
      );
    case 'scores':
      return <StatblockScoresField field={field} label={label} data={data} onChange={onChange} />;
    case 'rows':
      return <StatblockRowsField field={field} label={label} value={value} suggestions={suggestions} onChange={set} />;
    default:
      return (
        <Field label={label}>
          <Input value={text} onChange={(event) => set(event.target.value)} placeholder={placeholder} />
        </Field>
      );
  }
}
