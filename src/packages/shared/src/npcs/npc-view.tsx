import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useId, useMemo } from 'react';

import { DocumentAside, DocumentLayout, DocumentMain, Heading, HeadingSize } from '@lorewyrm/design-system';

import type { ArticleData } from '../articles/article-data';
import { useTextLanguage } from '../articles/article-language-hint';
import type { ArticleListItem } from '../articles/article-list-item';
import { ArticleReading } from '../articles/article-reading';
import { LinkScopeKind } from '../links/can-link';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { StatblockSourceKind } from '../statblocks/statblock-source';
import { NpcSecrets, NpcSecretsHeader } from './npc.styled';
import { NpcAppearances } from './npc-appearances';
import { NpcBoundary } from './npc-boundary';
import { type NpcData, statblockChoiceOf } from './npc-draft';
import { NpcGameMasterBadge } from './npc-game-master-badge';
import { NpcGroup } from './npc-group';
import { NpcLootSection } from './npc-loot-section';
import { NpcSecretTexts } from './npc-secret-texts';
import { NpcSecretsGroup } from './npc-secrets-group';
import { NpcSectionBlock } from './npc-section-block';
import { NpcSheet } from './npc-sheet';
import { NpcStatblockControl } from './npc-statblock-control';
import { NpcStatblockSection } from './npc-statblock-section';
import { NpcTexts } from './npc-texts';
import { hasVitals, vitalsOf } from './npc-vitals-values';

export type NpcViewProps = {
  campaignId: string;
  article: ArticleData;
  npc: NpcData;
  articles: readonly ArticleListItem[];
  toolbar: ReactNode;
  facts: ReactNode;
  onChanged: () => void;
};

export function NpcView({ campaignId, article, npc, articles, toolbar, facts, onChanged }: NpcViewProps) {
  const { t } = useLingui();
  const statblockHeadingId = useId();
  const statblock = useMemo(() => statblockChoiceOf(npc), [npc]);
  const canEdit = article.viewerCanEdit;
  const vitals = useMemo(() => (npc.vitals ? vitalsOf(npc.vitals) : null), [npc.vitals]);
  const hasSheet =
    canEdit && vitals && statblock?.kind !== StatblockSourceKind.Character && (statblock || hasVitals(vitals));
  const picks = npc.statblock?.choices ?? [];
  const lang = useTextLanguage(article.language);

  return (
    <LinkScope scope={LinkScopeKind.Campaign} self={{ kind: LinkKind.Article, id: article.id }}>
      <DocumentLayout>
        <DocumentMain>
          <ArticleReading article={article} campaignId={campaignId} showNpcDetails={false} />
          {hasSheet && (
            <NpcSheet
              key={article.id}
              campaignId={campaignId}
              articleId={article.id}
              name={article.name}
              role={article.role ?? null}
              vitals={vitals}
              choice={statblock}
              picks={picks}
            />
          )}
          {statblock && (
            <NpcSecrets aria-labelledby={statblockHeadingId}>
              <NpcSecretsHeader>
                <Heading level={3} size={HeadingSize.Medium} id={statblockHeadingId}>
                  {t`Stat block`}
                </Heading>
                <NpcGameMasterBadge />
              </NpcSecretsHeader>
              <NpcBoundary key={statblock.id}>
                <NpcStatblockSection
                  campaignId={campaignId}
                  articleId={article.id}
                  choice={statblock}
                  picks={picks}
                  sectionLevel={4}
                />
              </NpcBoundary>
            </NpcSecrets>
          )}
        </DocumentMain>
        <DocumentAside label={t`Details`} isSticky={false}>
          {toolbar}
          {facts}
          <NpcGroup campaignId={campaignId} article={article} onChanged={onChanged} />
          <NpcTexts npc={npc} isCompact lang={lang} />
          {canEdit && (
            <NpcSecretsGroup level={3} isCompact>
              <NpcSecretTexts npc={npc} lang={lang} />
              {!article.companion && (
                <NpcSectionBlock title={t`Stat block`} level={4}>
                  <NpcBoundary>
                    <NpcStatblockControl
                      campaignId={campaignId}
                      articleId={article.id}
                      value={statblock}
                      picks={picks}
                      maximumHitPoints={vitals?.maximumHitPoints ?? null}
                    />
                  </NpcBoundary>
                </NpcSectionBlock>
              )}
              <NpcLootSection campaignId={campaignId} npc={npc} />
              <NpcSectionBlock title={t`Appears in`} level={4}>
                <NpcBoundary>
                  <NpcAppearances campaignId={campaignId} articleId={article.id} articles={articles} />
                </NpcBoundary>
              </NpcSectionBlock>
            </NpcSecretsGroup>
          )}
        </DocumentAside>
      </DocumentLayout>
    </LinkScope>
  );
}
