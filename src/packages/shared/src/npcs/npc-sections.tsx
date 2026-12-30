import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { NpcBoundary } from './npc-boundary';
import { lootOf, type NpcData, statblockChoiceOf } from './npc-draft';
import { NpcLootSection } from './npc-loot-section';
import { NpcSecretTexts } from './npc-secret-texts';
import { NpcSecretsGroup } from './npc-secrets-group';
import { NpcSectionBlock } from './npc-section-block';
import { NpcStatblockSection } from './npc-statblock-section';
import { npcSecretFields, npcTextFields } from './npc-text-field';
import { NpcTexts } from './npc-texts';

type NpcSectionsProps = {
  campaignId: string;
  articleId: string;
  npc: NpcData;
  language: string | null | undefined;
  showStatblock: boolean;
};

export function NpcSections({ campaignId, articleId, npc, language, showStatblock }: NpcSectionsProps) {
  const { t } = useLingui();
  const statblock = useMemo(() => (showStatblock ? statblockChoiceOf(npc) : null), [npc, showStatblock]);

  return (
    <>
      <NpcTexts npc={npc} language={language} />
      {hasNpcSecrets(npc, statblock !== null) && (
        <NpcSecretsGroup level={3}>
          <NpcSecretTexts npc={npc} language={language} />
          {statblock && (
            <NpcSectionBlock title={t`Stat block`} level={4}>
              <NpcBoundary key={statblock.id}>
                <NpcStatblockSection
                  campaignId={campaignId}
                  articleId={articleId}
                  choice={statblock}
                  picks={npc.statblock?.choices ?? []}
                  sectionLevel={5}
                />
              </NpcBoundary>
            </NpcSectionBlock>
          )}
          <NpcLootSection campaignId={campaignId} npc={npc} />
        </NpcSecretsGroup>
      )}
    </>
  );
}

function hasNpcSecrets(npc: NpcData, hasStatblock: boolean): boolean {
  return npcSecretFields.some((field) => npc[field]) || hasStatblock || lootOf(npc).length > 0;
}

export function hasNpcContent(npc: NpcData): boolean {
  return npcTextFields.some((field) => npc[field]) || hasNpcSecrets(npc, statblockChoiceOf(npc) !== null);
}
