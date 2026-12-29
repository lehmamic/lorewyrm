import { useLingui } from '@lingui/react/macro';
import { BookMarked, PenLine } from 'lucide-react';
import { type Ref, useMemo, useRef, useState } from 'react';

import { Command, CommandGroup, CommandInput, CommandItem } from '@lorewyrm/design-system';

import { EntryRarityName } from '../compendium/entry-rarity';
import { entryTypesOfRows } from '../compendium/listed-rows';
import { useLoadedEntryNames } from '../compendium/use-loaded-entry-names';
import { useSectionLabel } from '../compendium/use-section-label';
import { useLinkIndex } from '../links/link-index-context';
import type { LinkTarget } from '../links/link-target';
import { EntrySearchList } from '../statblocks/entry-search-list';
import { PickerStatus } from '../statblocks/picker-status';
import { type EntrySearchScope, useEntrySearch } from '../statblocks/use-entry-search';
import { findDice } from './dice-expression';
import { type LootItem, maxTextLength } from './loot-item';
import { createLootMatcher } from './loot-match';
import { candidateValue, LootCandidateRows, LootMatchRow, type MatchedEntry } from './loot-match-rows';
import { LootSourceDescription } from './loot-source-description';
import { useDiceDescription } from './use-dice-description';

const noTargets: readonly LinkTarget[] = [];
const noTypes: readonly string[] = [];

// Two names that no row has: changing between them takes away what cmdk highlights by itself.
const nothingHighlighted = ['none', 'none-again'] as const;

function useLootMatch({ campaignId, types }: EntrySearchScope, text: string) {
  const index = useLinkIndex();
  const own = index?.campaignId === campaignId ? index : null;
  const targets = own?.targets ?? noTargets;
  const matcher = useMemo(() => createLootMatcher(targets, types ?? noTypes), [targets, types]);
  const match = useMemo(() => matcher(text), [matcher, text]);
  const { names } = useLoadedEntryNames(
    match.targets.map(({ id }) => id),
    campaignId,
  );

  return { match, labels: names, areNamesMissing: own?.isCompendiumMissing ?? true };
}

type LootSearchProps = {
  scope: EntrySearchScope;
  onAdd: (item: LootItem) => void;
  inputRef: Ref<HTMLInputElement>;
};

export function LootSearch({ scope, onAdd, inputRef }: LootSearchProps) {
  const { t } = useLingui();
  const describeDice = useDiceDescription();
  const [text, setText] = useState('');
  const [isAsked, setAsked] = useState(false);
  const [highlighted, setHighlighted] = useState<string>(nothingHighlighted[0]);
  const [wasFocused, setWasFocused] = useState(false);
  const isBrowsing = useRef(false);
  const { entries, sections, total, next, isLoading, hasFailed } = useEntrySearch(scope, text);
  const sectionLabel = useSectionLabel(entryTypesOfRows(entries));
  const compendium = t`Compendium`;
  const entered = text.trim();
  const isOpen = wasFocused || entered !== '';
  const { match, labels, areNamesMissing } = useLootMatch(scope, entered);
  const isChoosing = isAsked && match.targets.length > 1;
  const enter = (next: string) => {
    setText(next);
    setAsked(false);
    isBrowsing.current = false;
  };
  const browse = () => {
    isBrowsing.current = true;
  };
  // Why: without a text Enter must not add the first of all items by accident.
  const highlight = (value: string) =>
    setHighlighted((current) =>
      entered !== '' || isBrowsing.current ? value : nothingHighlighted[current === nothingHighlighted[0] ? 1 : 0],
    );
  const ask = () => {
    setAsked(true);
    // Why: cmdk highlights nothing when the rows of the search and the first row go away together.
    setHighlighted(candidateValue(match.targets[0]!));
  };
  const add = (item: Omit<LootItem, 'key' | 'carriers'>) => {
    onAdd({ key: crypto.randomUUID(), carriers: null, ...item });
    enter('');
  };
  const addEntry = ({ id, name, rarity, count }: MatchedEntry) => add({ entryId: id, text: null, name, rarity, count });
  const freeText = (
    <CommandItem
      value="text"
      icon={<PenLine aria-hidden />}
      description={describeDice(findDice(entered))}
      onSelect={() => add({ entryId: null, text: entered, name: null, rarity: null, count: 1 })}
    >
      {t`Add «${entered}» as free text`}
    </CommandItem>
  );
  const status = () => {
    if (entered === '') {
      return isOpen && hasFailed ? t`The compendium could not be searched.` : null;
    }
    if (isChoosing) {
      return t`Several items have this name. Choose the one you mean.`;
    }
    if (areNamesMissing) {
      return t`The names of the items are not loaded, so this stays a text. Pick an item from the list to link it.`;
    }
    if (isLoading) {
      return null;
    }
    if (hasFailed) {
      return t`The compendium could not be searched.`;
    }
    return entries.length === 0 && match.targets.length === 0
      ? t`Nothing found. Only books that are unlocked in this campaign are searched.`
      : null;
  };
  const label = t`Add loot`;

  return (
    <>
      <Command
        shouldFilter={false}
        label={label}
        loop={next === null}
        value={highlighted}
        onValueChange={highlight}
        onFocus={() => setWasFocused(true)}
        onPointerMoveCapture={browse}
        onKeyDown={({ key }) => key !== 'Enter' && browse()}
      >
        <CommandInput
          ref={inputRef}
          value={text}
          onValueChange={enter}
          maxLength={maxTextLength}
          placeholder={t`Search an item or write something like 2d6 gold`}
          aria-label={label}
        />
        <EntrySearchList
          label={label}
          next={isOpen && !isChoosing ? next : null}
          onHighlightLast={() => setHighlighted(entries.at(-1)?.id ?? nothingHighlighted[0])}
        >
          {entered !== '' && isChoosing && (
            <CommandGroup heading={t`Which item is «${entered}»?`}>
              <LootCandidateRows match={match} labels={labels} onPick={addEntry} />
              {freeText}
            </CommandGroup>
          )}
          {isOpen && !isChoosing && (
            <>
              {entered !== '' && (
                <CommandGroup>
                  {match.targets.length > 0 ? (
                    <LootMatchRow entered={entered} match={match} labels={labels} onPick={addEntry} onAsk={ask} />
                  ) : (
                    freeText
                  )}
                </CommandGroup>
              )}
              {sections.map((section, index) => {
                const label = sectionLabel(section);
                return (
                  <CommandGroup key={index} heading={label === null ? compendium : `${compendium} \u00b7 ${label}`}>
                    {section.items.map(({ id, name, source, rarity }) => (
                      <CommandItem
                        key={id}
                        value={id}
                        icon={<BookMarked aria-hidden />}
                        description={<LootSourceDescription rarity={rarity} source={source} />}
                        onSelect={() => add({ entryId: id, text: null, name, rarity, count: 1 })}
                      >
                        <EntryRarityName rarity={rarity}>{name}</EntryRarityName>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                );
              })}
            </>
          )}
        </EntrySearchList>
      </Command>
      <PickerStatus total={isOpen && !isChoosing ? total : 0}>{status()}</PickerStatus>
    </>
  );
}
