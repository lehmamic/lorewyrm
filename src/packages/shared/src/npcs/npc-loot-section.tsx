import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { useEntryNames } from '../compendium/use-entry-names';
import type { LootItem } from '../loot/loot-item';
import { LootList } from '../loot/loot-list';
import { NpcBoundary } from './npc-boundary';
import { lootOf, type NpcData } from './npc-draft';
import { NpcSectionBlock } from './npc-section-block';

function NamedLoot({ campaignId, loot }: { campaignId: string; loot: readonly LootItem[] }) {
  const ids = useMemo(() => [...new Set(loot.flatMap(({ entryId }) => entryId ?? []))], [loot]);
  const names = useEntryNames(ids, campaignId);

  return (
    <LootList items={loot.map((item) => (item.entryId ? { ...item, name: names.get(item.entryId) ?? null } : item))} />
  );
}

export function NpcLootSection({ campaignId, npc }: { campaignId: string; npc: NpcData }) {
  const { t } = useLingui();
  const loot = useMemo(() => lootOf(npc), [npc]);

  if (loot.length === 0) {
    return null;
  }

  return (
    <NpcSectionBlock title={t`Loot`} level={4}>
      {loot.some(({ entryId }) => entryId) ? (
        <NpcBoundary errorFallback={<LootList items={loot} />}>
          <NamedLoot campaignId={campaignId} loot={loot} />
        </NpcBoundary>
      ) : (
        <LootList items={loot} />
      )}
    </NpcSectionBlock>
  );
}
