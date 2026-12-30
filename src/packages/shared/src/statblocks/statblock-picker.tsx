import { useLingui } from '@lingui/react/macro';
import { BookMarked, Check, Skull, UserRound } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { Command, CommandGroup, CommandInput, CommandItem } from '@lorewyrm/design-system';

import { entryTypesOfRows } from '../compendium/listed-rows';
import { useSectionLabel } from '../compendium/use-section-label';
import { EntrySearchList } from './entry-search-list';
import { PickerStatus } from './picker-status';
import { PickerFrame } from './statblock-picker.styled';
import { type StatblockSource, StatblockSourceKind } from './statblock-source';
import { type EntrySearchScope, useEntrySearch } from './use-entry-search';

const icons: Record<StatblockSourceKind, ReactNode> = {
  entry: <BookMarked aria-hidden />,
  statblock: <Skull aria-hidden />,
  character: <UserRound aria-hidden />,
  npc: <UserRound aria-hidden />,
};

type NamedSource = { readonly id: string; readonly name: string; readonly searchTexts?: readonly string[] };

export type StatblockPickerProps = EntrySearchScope & {
  label: string;
  statblocks?: readonly NamedSource[];
  npcs?: readonly NamedSource[];
  value: StatblockSource | null;
  status?: string;
  onChange: (source: StatblockSource) => void;
};

export function StatblockPicker({
  label,
  statblocks = [],
  npcs = [],
  value,
  status,
  onChange,
  ...scope
}: StatblockPickerProps) {
  const { t } = useLingui();
  const [text, setText] = useState('');
  const [highlighted, setHighlighted] = useState('');
  const { entries, sections, total, next, isLoading, hasFailed } = useEntrySearch(scope, text);
  const sectionLabel = useSectionLabel(entryTypesOfRows(entries));
  const compendium = t`Compendium`;
  const wanted = text.trim().toLowerCase();
  const matches = ({ name, searchTexts = [] }: NamedSource) =>
    [name, ...searchTexts].some((value) => value.toLowerCase().includes(wanted));
  const own = statblocks.filter(matches);
  const people = npcs.filter(matches);
  const selectedName = value?.name;
  const isEmpty = !isLoading && !hasFailed && own.length === 0 && people.length === 0 && entries.length === 0;

  const item = (source: StatblockSource, description: string | null) => {
    const isSelected = value?.kind === source.kind && value.id === source.id;

    return (
      <CommandItem
        key={source.id}
        value={`${source.kind}:${source.id}`}
        icon={isSelected ? <Check aria-hidden /> : icons[source.kind]}
        description={description}
        onSelect={() => onChange(source)}
      >
        {source.name}
      </CommandItem>
    );
  };

  return (
    <PickerFrame $fitsRows={scope.types === null}>
      <Command
        shouldFilter={false}
        label={label}
        loop={next === null}
        value={highlighted}
        onValueChange={setHighlighted}
      >
        <CommandInput value={text} onValueChange={setText} placeholder={label} aria-label={label} />
        <EntrySearchList
          label={label}
          next={next}
          onHighlightLast={() => setHighlighted(`${StatblockSourceKind.Entry}:${entries.at(-1)?.id}`)}
        >
          {own.length > 0 && (
            <CommandGroup heading={t`Own stat blocks`}>
              {own.map(({ id, name }) => item({ kind: StatblockSourceKind.Statblock, id, name }, null))}
            </CommandGroup>
          )}
          {people.length > 0 && (
            <CommandGroup heading={t`NPCs`}>
              {people.map(({ id, name }) => item({ kind: StatblockSourceKind.Npc, id, name }, null))}
            </CommandGroup>
          )}
          {sections.map((section, index) => {
            const heading = sectionLabel(section);
            return (
              <CommandGroup key={index} heading={heading === null ? compendium : `${compendium} \u00b7 ${heading}`}>
                {section.items.map(({ id, name, source }) =>
                  item({ kind: StatblockSourceKind.Entry, id, name }, source),
                )}
              </CommandGroup>
            );
          })}
        </EntrySearchList>
      </Command>
      <PickerStatus total={own.length + people.length + total}>
        {hasFailed
          ? t`The compendium could not be searched.`
          : isEmpty
            ? scope.types
              ? t`Nothing found. Only books that are unlocked in this campaign are searched.`
              : text.trim() === ''
                ? t`No own stat block and no NPC is left to pick.`
                : t`Nothing found. Try another name.`
            : (status ?? (value ? t`Selected: ${selectedName}` : t`Nothing selected yet.`))}
      </PickerStatus>
    </PickerFrame>
  );
}
