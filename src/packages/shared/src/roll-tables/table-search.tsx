import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';
import { useState } from 'react';

import { Command, CommandGroup, CommandInput, CommandItem } from '@lorewyrm/design-system';

import { EntrySearchList } from '../statblocks/entry-search-list';
import { PickerStatus } from '../statblocks/picker-status';
import { PickerFrame } from '../statblocks/statblock-picker.styled';
import { useEntrySearch } from '../statblocks/use-entry-search';

const everyType: readonly string[] = [];

type TableSearchProps = { campaignId: string; systemId: string; onPick: (tableId: string) => void };

export function TableSearch({ campaignId, systemId, onPick }: TableSearchProps) {
  const { t } = useLingui();
  const [text, setText] = useState('');
  const [highlighted, setHighlighted] = useState('');
  const { entries, total, next, isLoading, hasFailed } = useEntrySearch(
    { campaignId, systemId, types: everyType, onlyRollTables: true },
    text,
  );
  const label = t`Search random tables`;
  const status = () => {
    if (hasFailed) {
      return t`The compendium could not be searched.`;
    }
    return !isLoading && entries.length === 0
      ? t`Nothing found. Only books that are unlocked in this campaign are searched.`
      : null;
  };

  return (
    <PickerFrame>
      <Command
        shouldFilter={false}
        label={label}
        loop={next === null}
        value={highlighted}
        onValueChange={setHighlighted}
      >
        <CommandInput value={text} onValueChange={setText} placeholder={label} aria-label={label} />
        <EntrySearchList label={label} next={next} onHighlightLast={() => setHighlighted(entries.at(-1)?.id ?? '')}>
          <CommandGroup>
            {entries.map(({ id, name, source }) => (
              <CommandItem
                key={id}
                value={id}
                icon={<Dices aria-hidden />}
                description={source}
                onSelect={() => onPick(id)}
              >
                {name}
              </CommandItem>
            ))}
          </CommandGroup>
        </EntrySearchList>
      </Command>
      <PickerStatus total={total}>{status()}</PickerStatus>
    </PickerFrame>
  );
}
