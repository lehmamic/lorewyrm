import { useLingui } from '@lingui/react/macro';
import { X } from 'lucide-react';
import { useRef } from 'react';

import { Combobox, IconButton, NumberInput, ToggleChip } from '@lorewyrm/design-system';
import type { StatblockField, StatblockSuggestion } from '@lorewyrm/plugin-api';

import { formatModifier } from '../compendium/format-modifier';
import { useLocale } from '../i18n/locale-provider';
import { useLocalize } from '../rule-engine/use-localize';
import type { StatblockValue } from './statblock-data';
import { FieldGroup, FieldGroupLabel } from './statblock-field.styled';
import { RowBonus, RowItem, RowList, RowName, RowSuggestions } from './statblock-rows-field.styled';

type Row = { id: string; bonus: number };

export type StatblockRowsFieldProps = {
  field: StatblockField;
  label: string;
  value: StatblockValue | undefined;
  suggestions?: Readonly<Record<string, StatblockSuggestion>>;
  onChange: (rows: Row[]) => void;
};

export function StatblockRowsField({ field, label, value, suggestions, onChange }: StatblockRowsFieldProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();
  const addRef = useRef<HTMLButtonElement>(null);
  const options = field.options ?? [];
  const rows = Array.isArray(value) ? value.filter((row): row is Row => typeof row === 'object') : [];
  const nameOf = (id: string) => {
    const option = options.find((candidate) => candidate.id === id);
    return option ? localize(option.label) : id;
  };
  const setBonus = (id: string, bonus: number) =>
    onChange(rows.map((row) => (row.id === id ? { id, bonus: Math.round(bonus) } : row)));

  return (
    <FieldGroup>
      <FieldGroupLabel>{label}</FieldGroupLabel>
      {rows.length > 0 && (
        <RowList aria-label={label}>
          {rows.map(({ id, bonus }) => {
            const name = nameOf(id);
            const suggestion = suggestions?.[id];
            const choices = suggestion
              ? [
                  { key: 'proficient', title: t`Proficient`, bonus: suggestion.proficient },
                  ...(suggestion.expert === undefined
                    ? []
                    : [{ key: 'expert', title: t`Expertise`, bonus: suggestion.expert }]),
                ]
              : [];

            return (
              <RowItem key={id}>
                <RowName>{name}</RowName>
                <RowBonus>
                  <NumberInput
                    value={bonus}
                    onValueChange={(next) => setBonus(id, next ?? 0)}
                    min={field.min}
                    max={field.max}
                    locale={locale}
                    aria-label={t`${name} bonus`}
                    decrementLabel={t`Decrease ${name}`}
                    incrementLabel={t`Increase ${name}`}
                  />
                </RowBonus>
                <IconButton
                  label={t`Remove ${name}`}
                  icon={<X aria-hidden />}
                  onClick={() => {
                    onChange(rows.filter((row) => row.id !== id));
                    addRef.current?.focus();
                  }}
                />
                <RowSuggestions>
                  {choices.map((choice) => (
                    <ToggleChip
                      key={choice.key}
                      pressed={bonus === choice.bonus}
                      aria-label={`${name}: ${choice.title} ${formatModifier(choice.bonus)}`}
                      onPressedChange={() => setBonus(id, choice.bonus)}
                    >
                      {choice.title} {formatModifier(choice.bonus)}
                    </ToggleChip>
                  ))}
                </RowSuggestions>
              </RowItem>
            );
          })}
        </RowList>
      )}
      <Combobox
        ref={addRef}
        aria-label={t`Add to ${label}`}
        value={null}
        options={options
          .filter((option) => rows.every((row) => row.id !== option.id))
          .map((option) => ({ value: option.id, label: localize(option.label) }))}
        onValueChange={(id) => onChange([...rows, { id, bonus: suggestions?.[id]?.proficient ?? 0 }])}
        placeholder={t`Add…`}
        searchPlaceholder={t`Search`}
        emptyText={t`Nothing found`}
      />
    </FieldGroup>
  );
}
