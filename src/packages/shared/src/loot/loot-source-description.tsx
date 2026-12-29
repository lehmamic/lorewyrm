import { type EntryRarity, EntryRarityBadge } from '../compendium/entry-rarity';

type LootSourceDescriptionProps = { rarity: EntryRarity | null | undefined; source: string | null };

export function LootSourceDescription({ rarity, source }: LootSourceDescriptionProps) {
  return rarity ? (
    <>
      <EntryRarityBadge rarity={rarity} /> {source}
    </>
  ) : (
    source
  );
}
