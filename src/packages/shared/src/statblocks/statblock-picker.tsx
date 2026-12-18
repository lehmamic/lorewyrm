import { useLingui } from '@lingui/react/macro';
import { BookMarked, Check, Skull } from 'lucide-react';
import { useState } from 'react';

import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Text,
  TextColor,
  TextSize,
} from '@dm-tool/design-system';

import { PickerFrame } from './statblock-picker.styled';
import { type StatblockSource, StatblockSourceKind } from './statblock-source';
import { type EntrySearchScope, useEntrySearch } from './use-entry-search';

export type StatblockPickerProps = EntrySearchScope & {
  label: string;
  statblocks?: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  value: StatblockSource | null;
  onChange: (source: StatblockSource) => void;
};

export function StatblockPicker({ label, statblocks = [], value, onChange, ...scope }: StatblockPickerProps) {
  const { t } = useLingui();
  const [text, setText] = useState('');
  const { entries, isLoading, hasFailed } = useEntrySearch(scope, text);
  const own = statblocks.filter(({ name }) => name.toLowerCase().includes(text.trim().toLowerCase()));
  const selectedName = value?.name;
  const isEmpty = !isLoading && !hasFailed && own.length === 0 && entries.length === 0;

  const item = (source: StatblockSource, description: string | null) => {
    const isSelected = value?.kind === source.kind && value.id === source.id;
    const icon = source.kind === StatblockSourceKind.Entry ? <BookMarked aria-hidden /> : <Skull aria-hidden />;

    return (
      <CommandItem
        key={source.id}
        value={`${source.kind}:${source.id}`}
        icon={isSelected ? <Check aria-hidden /> : icon}
        description={description}
        onSelect={() => onChange(source)}
      >
        {source.name}
      </CommandItem>
    );
  };

  return (
    <PickerFrame>
      <Command shouldFilter={false} label={label}>
        <CommandInput value={text} onValueChange={setText} placeholder={label} aria-label={label} />
        <CommandList label={label}>
          {own.length > 0 && (
            <CommandGroup heading={t`Own stat blocks`}>
              {own.map(({ id, name }) => item({ kind: StatblockSourceKind.Statblock, id, name }, null))}
            </CommandGroup>
          )}
          {entries.length > 0 && (
            <CommandGroup heading={t`Compendium`}>
              {entries.map(({ id, name, source }) => item({ kind: StatblockSourceKind.Entry, id, name }, source))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
      <Text size={TextSize.Small} color={TextColor.Secondary} role="status">
        {hasFailed
          ? t`The compendium could not be searched.`
          : isEmpty
            ? t`Nothing found. Only books that are unlocked in this campaign are searched.`
            : value
              ? t`Selected: ${selectedName}`
              : t`Nothing selected yet.`}
      </Text>
    </PickerFrame>
  );
}
