import { useMemo } from 'react';

import { useEntryNames } from '../compendium/use-entry-names';
import type { LootItem } from '../loot/loot-item';
import { LootList } from '../loot/loot-list';

export function NpcLootSection({ campaignId, loot }: { campaignId: string; loot: readonly LootItem[] }) {
  const ids = useMemo(() => [...new Set(loot.flatMap(({ entryId }) => entryId ?? []))], [loot]);
  const names = useEntryNames(ids, campaignId);

  return (
    <LootList items={loot.map((item) => (item.entryId ? { ...item, name: names.get(item.entryId) ?? null } : item))} />
  );
}
