import { useLingui } from '@lingui/react/macro';

import { CompendiumEntryLink } from '../compendium/compendium-entry-link';
import { useCompendiumPeek } from '../compendium/compendium-peek-context';
import { EntryRarityBadge, EntryRarityName } from '../compendium/entry-rarity';
import { EntryHoverCard } from '../links/entry-hover-card';
import { useEntryTarget } from '../links/entry-name';
import { findDice } from './dice-expression';
import { LootItems, LootName, LootRow } from './loot.styled';
import type { LootItem } from './loot-item';
import { LootRoll } from './loot-roll';

function LootedEntry({ entryId, item }: { entryId: string; item: LootItem }) {
  const campaignId = useCompendiumPeek()?.campaignId ?? null;
  const name = item.name ?? entryId;
  const target = useEntryTarget(entryId, name);

  return (
    <LootRow>
      <LootName>
        <EntryHoverCard target={target} campaignId={campaignId}>
          <span>
            <CompendiumEntryLink entryId={entryId}>
              <EntryRarityName rarity={item.rarity}>{name}</EntryRarityName>
            </CompendiumEntryLink>
          </span>
        </EntryHoverCard>
      </LootName>
      <EntryRarityBadge rarity={item.rarity} />
    </LootRow>
  );
}

function LootEntry({ item }: { item: LootItem }) {
  if (item.entryId) {
    return <LootedEntry entryId={item.entryId} item={item} />;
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
