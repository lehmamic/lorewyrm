import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { DocumentAside, DocumentFooter, DocumentLayout, DocumentMain } from '@lorewyrm/design-system';

import { EncounterLinkKind } from '../encounters/encounter-link';
import { LinkedEncounters } from '../encounters/linked-encounters';
import { ArticleNpcs } from '../npcs/article-npcs';
import { NpcView } from '../npcs/npc-view';
import { RunFromHere } from '../session-run/run-from-here';
import { ArticleCategory } from './article-category';
import type { ArticleData } from './article-data';
import { ArticleFacts } from './article-facts';
import type { ArticlePathOf } from './article-links';
import type { ArticleListItem } from './article-list-item';
import { ArticlePlayedControl } from './article-played-control';
import { ArticleReading } from './article-reading';
import { type ArticleScope, ArticleScopeKind } from './article-scope';
import { ArticleStatusControl } from './article-status-control';
import { ArticleToolbar } from './article-toolbar';
import { ArticleAsideSection } from './article-view.styled';
import { PlotScenes } from './plot-scenes';
import { runTargetOf } from './run-target';
import { SceneLinks } from './scene-links';
import type { ArticlePlayedChange } from './use-article-played-change';
import type { ArticleStatusChange } from './use-article-status-change';
import type { SceneEditing } from './use-scene-links';

export type ArticleViewProps = {
  article: ArticleData;
  scope: ArticleScope;
  articles: readonly ArticleListItem[];
  scenes?: SceneEditing;
  pathOf: ArticlePathOf;
  onEdit: () => void;
  onDelete: () => void;
  statusChange: ArticleStatusChange;
  playedChange: ArticlePlayedChange;
  onCreateChild: (category?: ArticleCategory) => void;
  isDeleting: boolean;
  onChanged: () => void;
};

export function ArticleView({
  article,
  scope,
  articles,
  scenes,
  pathOf,
  onEdit,
  onDelete,
  statusChange,
  playedChange,
  onCreateChild,
  isDeleting,
  onChanged,
}: ArticleViewProps) {
  const { t } = useLingui();
  const { npc } = article;
  const runTarget = useMemo(
    () => (article.isCampaignArticle && article.viewerCanEdit ? runTargetOf(article, articles) : null),
    [article, articles],
  );
  const facts = <ArticleFacts article={article} articles={articles} pathOf={pathOf} />;
  const toolbar = article.viewerCanEdit && (
    <>
      <ArticleToolbar
        isDeleting={isDeleting}
        onEdit={onEdit}
        onDelete={onDelete}
        onCreateChild={() => onCreateChild()}
      />
      <ArticleStatusControl status={article.status} isNpc={npc != null} {...statusChange} />
      {article.isPlayed != null && <ArticlePlayedControl article={article} articles={articles} {...playedChange} />}
    </>
  );

  if (npc) {
    return (
      <NpcView
        campaignId={scope.id}
        article={article}
        npc={npc}
        articles={articles}
        toolbar={toolbar}
        facts={facts}
        onChanged={onChanged}
      />
    );
  }

  const holdsNpcs = article.category === ArticleCategory.Plot || article.category === ArticleCategory.Scene;

  return (
    <DocumentLayout>
      <DocumentMain>
        <ArticleReading article={article} campaignId={scope.kind === ArticleScopeKind.Campaign ? scope.id : null} />
      </DocumentMain>
      <DocumentAside label={t`Details`}>
        {runTarget && (
          <RunFromHere campaignId={scope.id} target={runTarget} isPlot={article.category === ArticleCategory.Plot} />
        )}
        {toolbar}
        {facts}
        {scenes && article.category === ArticleCategory.Scene && (
          <SceneLinks article={article} articles={articles} sceneLinks={scenes.links} pathOf={pathOf} />
        )}
        {holdsNpcs && article.isCampaignArticle && article.viewerCanEdit && (
          <ArticleAsideSection>
            <ArticleNpcs campaignId={scope.id} articleId={article.id} articles={articles} />
          </ArticleAsideSection>
        )}
        {article.category === ArticleCategory.Scene && article.isCampaignArticle && article.viewerCanEdit && (
          <ArticleAsideSection>
            <LinkedEncounters campaignId={scope.id} target={{ kind: EncounterLinkKind.Scene, id: article.id }} />
          </ArticleAsideSection>
        )}
      </DocumentAside>
      {scenes && article.category === ArticleCategory.Plot && article.isCampaignArticle && (
        <DocumentFooter>
          <PlotScenes
            plot={article}
            articles={articles}
            sceneLinks={scenes.links}
            pathOf={pathOf}
            onCreateScene={() => onCreateChild(ArticleCategory.Scene)}
            onChangeTransitions={scenes.changeTransitions}
            onRestoreTransition={scenes.restoreTransition}
          />
        </DocumentFooter>
      )}
    </DocumentLayout>
  );
}
