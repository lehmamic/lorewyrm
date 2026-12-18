import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useMemo } from 'react';

import { Heading, HeadingSize, Spinner, Text, TextColor } from '@dm-tool/design-system';

import { LootList } from '../loot/loot-list';
import { MarkdownText } from '../markdown/markdown-text';
import { QueryBoundary } from '../relay/query-boundary';
import { NpcSection } from './npc.styled';
import { NpcCharacterStart } from './npc-character-start';
import { lootOf, type NpcData, statblockChoiceOf } from './npc-draft';
import { NpcLootSection } from './npc-loot-section';
import { NpcSecretsGroup } from './npc-secrets-group';
import { NpcStatblockSection } from './npc-statblock-section';
import { npcTextFields } from './npc-text-field';
import { useNpcLabels } from './use-npc-labels';

function Section({ title, level, children }: { title: string; level: 3 | 4; children: ReactNode }) {
  return (
    <NpcSection>
      <Heading level={level} size={level === 3 ? HeadingSize.Medium : HeadingSize.Small}>
        {title}
      </Heading>
      {children}
    </NpcSection>
  );
}

type NpcSectionsProps = { campaignId: string; articleId: string; npc: NpcData; canEdit: boolean };

export function NpcSections({ campaignId, articleId, npc, canEdit }: NpcSectionsProps) {
  const { t } = useLingui();
  const labels = useNpcLabels();
  const statblock = useMemo(() => statblockChoiceOf(npc), [npc]);
  const loot = useMemo(() => lootOf(npc), [npc]);
  const loading = <Spinner label={t`Loading`} />;
  const failed = <Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>;

  return (
    <>
      {npcTextFields.map((field) => {
        const text = npc[field];
        return text ? (
          <Section key={field} title={labels[field]} level={3}>
            <MarkdownText>{text}</MarkdownText>
          </Section>
        ) : null;
      })}
      {(npc.secret || statblock || loot.length > 0 || canEdit) && (
        <NpcSecretsGroup level={3}>
          {npc.secret && (
            <Section title={labels.secret} level={4}>
              <MarkdownText>{npc.secret}</MarkdownText>
            </Section>
          )}
          {statblock && (
            <Section title={t`Stat block`} level={4}>
              <QueryBoundary key={statblock.id} fallback={loading} errorFallback={failed}>
                <NpcStatblockSection campaignId={campaignId} choice={statblock} />
              </QueryBoundary>
            </Section>
          )}
          {!statblock && canEdit && (
            <Section title={t`Stat block`} level={4}>
              <QueryBoundary fallback={loading} errorFallback={failed}>
                <NpcCharacterStart campaignId={campaignId} articleId={articleId} />
              </QueryBoundary>
            </Section>
          )}
          {loot.length > 0 && (
            <Section title={t`Loot`} level={4}>
              {loot.some(({ entryId }) => entryId) ? (
                <QueryBoundary fallback={loading} errorFallback={<LootList items={loot} />}>
                  <NpcLootSection campaignId={campaignId} loot={loot} />
                </QueryBoundary>
              ) : (
                <LootList items={loot} />
              )}
            </Section>
          )}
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
