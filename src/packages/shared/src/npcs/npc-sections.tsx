import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { NpcBoundary } from './npc-boundary';
import { lootOf, type NpcData, statblockChoiceOf } from './npc-draft';
import { NpcLootSection } from './npc-loot-section';
import { NpcSecret } from './npc-secret';
import { NpcSecretsGroup } from './npc-secrets-group';
import { NpcSectionBlock } from './npc-section-block';
import { NpcStatblockSection } from './npc-statblock-section';
import { npcTextFields } from './npc-text-field';
import { NpcTexts } from './npc-texts';

export function NpcSections({ campaignId, npc }: { campaignId: string; npc: NpcData }) {
  const { t } = useLingui();
  const statblock = useMemo(() => statblockChoiceOf(npc), [npc]);

  return (
    <>
      <NpcTexts npc={npc} />
      {(npc.secret || statblock || lootOf(npc).length > 0) && (
        <NpcSecretsGroup level={3}>
          <NpcSecret npc={npc} />
          {statblock && (
            <NpcSectionBlock title={t`Stat block`} level={4}>
              <NpcBoundary key={statblock.id}>
                <NpcStatblockSection campaignId={campaignId} choice={statblock} sectionLevel={5} />
              </NpcBoundary>
            </NpcSectionBlock>
          )}
          <NpcLootSection campaignId={campaignId} npc={npc} />
        </NpcSecretsGroup>
      )}
    </>
  );
}

export function hasNpcContent(npc: NpcData): boolean {
  return (
    npcTextFields.some((field) => npc[field]) ||
    Boolean(npc.secret) ||
    statblockChoiceOf(npc) !== null ||
    lootOf(npc).length > 0
  );
}
