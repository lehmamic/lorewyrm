import { useLingui } from '@lingui/react/macro';

import { CompendiumEntryHover } from '../compendium/compendium-entry-hover';
import { EntryRarityBadge, EntryRarityName } from '../compendium/entry-rarity';
import { findDice } from './dice-expression';
import { LootItems, LootName, LootRow } from './loot.styled';
import type { LootItem } from './loot-item';
import { LootRoll } from './loot-roll';

function LootEntry({ item }: { item: LootItem }) {
  if (item.entryId) {
    return (
      <LootRow>
        <LootName>
          <CompendiumEntryHover entryId={item.entryId}>
            <EntryRarityName rarity={item.rarity}>{item.name ?? item.entryId}</EntryRarityName>
          </CompendiumEntryHover>
        </LootName>
        <EntryRarityBadge rarity={item.rarity} />
      </LootRow>
    );
  }

  const text = item.text ?? '';
  const dice = findDice(text);

  return (
    <LootRow>
      <LootName>{text}</LootName>
      {dice && <LootRoll dice={dice} label={text} />}
    </LootRow>
  );
}

export function LootList({ items }: { items: readonly LootItem[] }) {
  const { t } = useLingui();

  return (
    <LootItems aria-label={t`Loot`}>
      {items.map((item) => (
        <LootEntry key={item.key} item={item} />
      ))}
    </LootItems>
  );
}
