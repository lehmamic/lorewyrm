import { useLingui } from '@lingui/react/macro';

import { Text, TextColor, TextElement, TextSize } from '@lorewyrm/design-system';

import { CompendiumEntryLink } from '../compendium/compendium-entry-link';
import { useCompendiumPeek } from '../compendium/compendium-peek-context';
import { EntryRarityBadge, EntryRarityName } from '../compendium/entry-rarity';
import { EntryHoverCard } from '../links/entry-hover-card';
import { useEntryTarget } from '../links/entry-name';
import { findDice } from './dice-expression';
import { LootItems, LootName, LootRow } from './loot.styled';
import { type LootItem, shownCarriers } from './loot-item';
import { LootRoll } from './loot-roll';

type LootLinkProps = { entryId: string; name: string; rarity: LootItem['rarity'] };

export function LootLink({ entryId, name, rarity }: LootLinkProps) {
  const campaignId = useCompendiumPeek()?.campaignId ?? null;
  const target = useEntryTarget(entryId, name);

  return (
    <EntryHoverCard target={target} campaignId={campaignId}>
      <span>
        <CompendiumEntryLink entryId={entryId}>
          <EntryRarityName rarity={rarity}>{name}</EntryRarityName>
        </CompendiumEntryLink>
      </span>
    </EntryHoverCard>
  );
}

type LootEntryProps = { item: LootItem; quantity: number };

function Carriers({ item, quantity }: LootEntryProps) {
  const { t } = useLingui();
  const carriers = shownCarriers(item, quantity);

  return quantity > 1 ? (
    <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Secondary}>
      {carriers === null ? t`Each` : t`${carriers} of ${quantity}`}
    </Text>
  ) : null;
}

function LootEntry({ item, quantity }: LootEntryProps) {
  const { entryId, name, rarity, count } = item;

  if (entryId) {
    return (
      <LootRow>
        <LootName>
          {count > 1 && `${count} \u00d7 `}
          <LootLink entryId={entryId} name={name ?? entryId} rarity={rarity} />
        </LootName>
        <EntryRarityBadge rarity={rarity} />
        <Carriers item={item} quantity={quantity} />
      </LootRow>
    );
  }

  const text = item.text ?? '';
  const dice = findDice(text);

  return (
    <LootRow>
      <LootName>{text}</LootName>
      <Carriers item={item} quantity={quantity} />
      {dice && <LootRoll dice={dice} label={text} />}
    </LootRow>
  );
}

export function LootList({ items, quantity = 1 }: { items: readonly LootItem[]; quantity?: number }) {
  const { t } = useLingui();

  return (
    <LootItems aria-label={t`Loot`}>
      {items.map((item) => (
        <LootEntry key={item.key} item={item} quantity={quantity} />
      ))}
    </LootItems>
  );
}
