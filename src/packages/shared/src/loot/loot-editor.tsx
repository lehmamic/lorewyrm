import { useLingui } from '@lingui/react/macro';
import { BookMarked, PenLine, X } from 'lucide-react';
import { type Ref, useRef, useState } from 'react';

import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  ControlSize,
  IconButton,
  NumberInput,
  SegmentedControl,
  Text,
  TextColor,
  TextElement,
  TextSize,
} from '@lorewyrm/design-system';
import { entrySectionKey } from '@lorewyrm/plugin-api';

import { EntryRarityBadge, EntryRarityName } from '../compendium/entry-rarity';
import { entryTypesOfRows } from '../compendium/listed-rows';
import { useSectionLabel } from '../compendium/use-section-label';
import { useLocale } from '../i18n/locale-provider';
import { type EntrySearchScope, useEntrySearch } from '../statblocks/use-entry-search';
import { type DiceExpression, findDice, formatAverage, formatDice } from './dice-expression';
import { LootCarriers, LootEditorFrame, LootItems, LootName, LootRow } from './loot.styled';
import { type LootItem, shownCarriers } from './loot-item';

const maxItems = 100;
const maxTextLength = 200;

export type LootEditorProps = {
  scope: EntrySearchScope;
  items: readonly LootItem[];
  onChange: (items: LootItem[]) => void;
  quantity?: number;
};

const Carried = { Each: 'each', Some: 'some' } as const;

type LootCarriersFieldProps = {
  name: string;
  item: LootItem;
  quantity: number;
  onChange: (carriers: number | null) => void;
};

function LootCarriersField({ name, item, quantity, onChange }: LootCarriersFieldProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const carriers = shownCarriers(item, quantity);
  const current = carriers === null ? Carried.Each : Carried.Some;

  return (
    <LootCarriers>
      <SegmentedControl
        aria-label={t`Who has ${name}`}
        size={ControlSize.Small}
        options={[
          { value: Carried.Each, label: t`Each` },
          { value: Carried.Some, label: t`Only some` },
        ]}
        value={current}
        onValueChange={(next) => next !== current && onChange(next === Carried.Each ? null : 1)}
      />
      {carriers !== null && (
        <>
          <NumberInput
            aria-label={t`How many have ${name}`}
            decrementLabel={t`One less`}
            incrementLabel={t`One more`}
            min={1}
            max={quantity}
            size={ControlSize.Small}
            locale={locale}
            value={carriers}
            onValueChange={(next) => next !== null && next !== carriers && onChange(Math.round(next))}
          />
          <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Secondary}>
            {t`of ${quantity}`}
          </Text>
        </>
      )}
    </LootCarriers>
  );
}

function useDiceDescription() {
  const { t } = useLingui();
  const { locale } = useLocale();

  return (dice: DiceExpression | null) => {
    if (!dice) {
      return null;
    }
    const expression = formatDice(dice, locale);
    const average = formatAverage(dice, locale);
    return t`${expression}, average ${average}`;
  };
}

type LootSearchProps = {
  scope: EntrySearchScope;
  onAdd: (item: LootItem) => void;
  inputRef: Ref<HTMLInputElement>;
};

function LootSearch({ scope, onAdd, inputRef }: LootSearchProps) {
  const { t } = useLingui();
  const describeDice = useDiceDescription();
  const [text, setText] = useState('');
  const { entries, sections, isLoading, hasFailed } = useEntrySearch(scope, text);
  const sectionLabel = useSectionLabel(entryTypesOfRows(entries));
  const compendium = t`Compendium`;
  const entered = text.trim();
  const add = (item: Omit<LootItem, 'key'>) => {
    onAdd({ key: crypto.randomUUID(), ...item });
    setText('');
  };
  const label = t`Add loot`;

  return (
    <>
      <Command shouldFilter={false} label={label}>
        <CommandInput
          ref={inputRef}
          value={text}
          onValueChange={setText}
          maxLength={maxTextLength}
          placeholder={t`Search an item or write something like 2d6 gold`}
          aria-label={label}
        />
        <CommandList label={label}>
          {entered !== '' && (
            <>
              <CommandGroup>
                <CommandItem
                  value="text"
                  icon={<PenLine aria-hidden />}
                  description={describeDice(findDice(entered))}
                  onSelect={() => add({ entryId: null, text: entered, name: null, rarity: null, carriers: null })}
                >
                  {t`Add «${entered}» as free text`}
                </CommandItem>
              </CommandGroup>
              {sections.map((section) => {
                const label = sectionLabel(section);
                return (
                  <CommandGroup
                    key={entrySectionKey(section)}
                    heading={label === null ? compendium : `${compendium} \u00b7 ${label}`}
                  >
                    {section.items.map(({ id, name, source, rarity }) => (
                      <CommandItem
                        key={id}
                        value={id}
                        icon={<BookMarked aria-hidden />}
                        description={
                          rarity ? (
                            <>
                              <EntryRarityBadge rarity={rarity} /> {source}
                            </>
                          ) : (
                            source
                          )
                        }
                        onSelect={() => add({ entryId: id, text: null, name, rarity, carriers: null })}
                      >
                        <EntryRarityName rarity={rarity}>{name}</EntryRarityName>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                );
              })}
            </>
          )}
        </CommandList>
      </Command>
      <Text size={TextSize.Small} color={TextColor.Secondary} role="status">
        {entered === '' || isLoading
          ? null
          : hasFailed
            ? t`The compendium could not be searched.`
            : entries.length === 0
              ? t`Nothing found. Only books that are unlocked in this campaign are searched.`
              : null}
      </Text>
    </>
  );
}

export function LootEditor({ scope, items, onChange, quantity = 1 }: LootEditorProps) {
  const { t } = useLingui();
  const describeDice = useDiceDescription();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <LootEditorFrame>
      {items.length > 0 && (
        <LootItems aria-label={t`Loot`}>
          {items.map((item) => {
            const name = item.text ?? item.name ?? item.entryId ?? '';
            const dice = item.text ? describeDice(findDice(item.text)) : null;

            return (
              <LootRow key={item.key} aria-label={name}>
                <LootName>
                  <EntryRarityName rarity={item.rarity}>{name}</EntryRarityName>
                </LootName>
                <EntryRarityBadge rarity={item.rarity} />
                {dice && (
                  <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Secondary}>
                    {dice}
                  </Text>
                )}
                <IconButton
                  label={t`Remove ${name}`}
                  icon={<X aria-hidden />}
                  onClick={() => {
                    onChange(items.filter(({ key }) => key !== item.key));
                    inputRef.current?.focus();
                  }}
                />
                {quantity > 1 && (
                  <LootCarriersField
                    name={name}
                    item={item}
                    quantity={quantity}
                    onChange={(carriers) =>
                      onChange(items.map((other) => (other.key === item.key ? { ...other, carriers } : other)))
                    }
                  />
                )}
              </LootRow>
            );
          })}
        </LootItems>
      )}
      {items.length < maxItems ? (
        <LootSearch scope={scope} onAdd={(item) => onChange([...items, item])} inputRef={inputRef} />
      ) : (
        <Text size={TextSize.Small} color={TextColor.Secondary}>
          {t`There is room for at most ${maxItems} items.`}
        </Text>
      )}
    </LootEditorFrame>
  );
}
