import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useId, useMemo } from 'react';

import { DocumentAside, DocumentLayout, DocumentMain, Heading, HeadingSize } from '@dm-tool/design-system';

import type { ArticleData } from '../articles/article-data';
import { ArticleReading } from '../articles/article-reading';
import { LinkScopeKind } from '../links/can-link';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { NpcSecrets, NpcSecretsHeader } from './npc.styled';
import { NpcAppearances } from './npc-appearances';
import { NpcBoundary } from './npc-boundary';
import { type NpcData, statblockChoiceOf } from './npc-draft';
import { NpcGameMasterBadge } from './npc-game-master-badge';
import { NpcLootSection } from './npc-loot-section';
import { NpcRelease } from './npc-release';
import { NpcSecret } from './npc-secret';
import { NpcSecretsGroup } from './npc-secrets-group';
import { NpcSectionBlock } from './npc-section-block';
import { NpcStatblockControl } from './npc-statblock-control';
import { NpcStatblockSection } from './npc-statblock-section';
import { NpcTexts } from './npc-texts';

export type NpcViewProps = {
  campaignId: string;
  article: ArticleData;
  npc: NpcData;
  toolbar: ReactNode;
  facts: ReactNode;
  onReleaseChanged: () => void;
};

export function NpcView({ campaignId, article, npc, toolbar, facts, onReleaseChanged }: NpcViewProps) {
  const { t } = useLingui();
  const statblockHeadingId = useId();
  const statblock = useMemo(() => statblockChoiceOf(npc), [npc]);
  const canEdit = article.viewerCanEdit;

  return (
    <LinkScope scope={LinkScopeKind.Campaign} self={{ kind: LinkKind.Article, id: article.id }}>
      <DocumentLayout isReading>
        <DocumentMain>
          <ArticleReading article={article} campaignId={campaignId} showNpcDetails={false} />
          {statblock && (
            <NpcSecrets aria-labelledby={statblockHeadingId}>
              <NpcSecretsHeader>
                <Heading level={3} size={HeadingSize.Medium} id={statblockHeadingId}>
                  {t`Stat block`}
                </Heading>
                <NpcGameMasterBadge />
              </NpcSecretsHeader>
              <NpcBoundary key={statblock.id}>
                <NpcStatblockSection campaignId={campaignId} choice={statblock} sectionLevel={4} />
              </NpcBoundary>
            </NpcSecrets>
          )}
        </DocumentMain>
        <DocumentAside label={t`Details`} isSticky={false}>
          {toolbar}
          {canEdit && (
            <NpcRelease articleId={article.id} isReleased={article.isReleased} onChanged={onReleaseChanged} />
          )}
          {facts}
          <NpcTexts npc={npc} isCompact />
          {canEdit && (
            <NpcSecretsGroup level={3} isCompact>
              <NpcSecret npc={npc} />
              <NpcSectionBlock title={t`Stat block`} level={4}>
                <NpcBoundary>
                  <NpcStatblockControl campaignId={campaignId} articleId={article.id} value={statblock} />
                </NpcBoundary>
              </NpcSectionBlock>
              <NpcLootSection campaignId={campaignId} npc={npc} />
              <NpcSectionBlock title={t`Appears in`} level={4}>
                <NpcBoundary>
                  <NpcAppearances campaignId={campaignId} articleId={article.id} />
                </NpcBoundary>
              </NpcSectionBlock>
            </NpcSecretsGroup>
          )}
        </DocumentAside>
      </DocumentLayout>
    </LinkScope>
  );
}
