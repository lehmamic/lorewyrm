import { useLingui } from '@lingui/react/macro';
import { Minus, Plus, X } from 'lucide-react';

import { Badge, Combobox, ControlSize, IconButton, Text, Tone } from '@lorewyrm/design-system';

import { EntryDetailsButton } from '../workflows/entry-details-button';
import { EntryList, EntryRow } from './sheet-field.styled';
import { missingValue } from './widgets/widget-props';

export type ActiveCondition = { readonly entryId: string; readonly level: number };

export type ConditionOption = { value: string; label: string };

type ConditionListProps = {
  label: string;
  active: readonly ActiveCondition[];
  options: readonly ConditionOption[];
  levels: { readonly [id: string]: number } | undefined;
  nameOf: (entryId: string) => string;
  isCompact?: boolean;
  onChange?: (entryId: string, level: number) => void;
};

export function ConditionList({
  label,
  active,
  options,
  levels,
  nameOf,
  isCompact = false,
  onChange,
}: ConditionListProps) {
  const { t } = useLingui();

  return (
    <>
      {active.length === 0 && !isCompact && <Text>{missingValue}</Text>}
      {active.length > 0 && (
        <EntryList aria-label={label}>
          {active.map(({ entryId, level }) => {
            const name = nameOf(entryId);
            const highest = levels?.[entryId] ?? 1;
            return (
              <EntryRow key={entryId}>
                <Badge tone={Tone.Warning}>{highest > 1 ? t`${name} ${level}` : name}</Badge>
                {onChange && highest > 1 && (
                  <>
                    <IconButton
                      size={ControlSize.Small}
                      label={t`Lower ${name}`}
                      icon={<Minus aria-hidden />}
                      onClick={() => onChange(entryId, level - 1)}
                    />
                    <IconButton
                      size={ControlSize.Small}
                      label={t`Raise ${name}`}
                      icon={<Plus aria-hidden />}
                      disabled={level >= highest}
                      onClick={() => onChange(entryId, level + 1)}
                    />
                  </>
                )}
                <EntryDetailsButton entryId={entryId} name={name} />
                {onChange && (
                  <IconButton
                    size={ControlSize.Small}
                    label={t`Remove ${name}`}
                    icon={<X aria-hidden />}
                    onClick={() => onChange(entryId, 0)}
                  />
                )}
              </EntryRow>
            );
          })}
        </EntryList>
      )}
      {onChange && (
        <Combobox
          aria-label={t`Add a condition`}
          size={isCompact ? ControlSize.Small : undefined}
          options={options.filter(({ value }) => !active.some(({ entryId }) => entryId === value))}
          value={null}
          onValueChange={(id) => onChange(id, 1)}
          placeholder={t`Add a condition`}
          searchPlaceholder={t`Search conditions`}
          emptyText={t`No condition found`}
        />
      )}
    </>
  );
}
