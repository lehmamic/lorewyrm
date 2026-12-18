import { useLingui } from '@lingui/react/macro';
import { BookOpen, VenetianMask } from 'lucide-react';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { useNavigate } from 'react-router';

import { EmptyState, Heading, HeadingSize } from '@dm-tool/design-system';

import type { ArticlePathOf } from '../../articles/article-links';
import type { ArticleListItem } from '../../articles/article-list-item';
import { type ArticleScope, ArticleScopeKind, scopeVariables } from '../../articles/article-scope';
import { applyOrder, moveAmongSiblings } from '../../articles/article-tree';
import { ArticleTreePanel } from '../../articles/article-tree-panel';
import { NewArticleDialog } from '../../articles/new-article-dialog';
import { useReorderArticlesMutation } from '../../articles/use-reorder-articles-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { PageQueryBoundary } from '../page-query-boundary';
import {
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceRoot,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from '../workspace.styled';
import type { articlesWorkspace_articles$key } from './__generated__/articlesWorkspace_articles.graphql';
import { ArticleDetail } from './article-detail';

const articlesFragment = graphql`
  fragment articlesWorkspace_articles on ArticleSummary @relay(plural: true) {
    articleId
    parentId
    name
    category
    order
    status
    summary
    isCampaignArticle
    isReleased
  }
`;

function toItems(
  articles: ReadonlyArray<{
    readonly articleId: string;
    readonly parentId: string | null | undefined;
    readonly name: string;
    readonly category: string;
    readonly order: number | null | undefined;
    readonly status: string;
    readonly summary: string | null | undefined;
    readonly isCampaignArticle: boolean;
    readonly isReleased: boolean;
  }>,
): ArticleListItem[] {
  return articles.map((article) => ({
    id: article.articleId,
    parentId: article.parentId ?? null,
    name: article.name,
    category: article.category,
    order: article.order ?? null,
    status: article.status,
    summary: article.summary ?? null,
    isCampaignArticle: article.isCampaignArticle,
    isReleased: article.isReleased,
  }));
}

export type ArticlesWorkspaceProps = {
  scope: ArticleScope;
  title: string;
  subtitle: ReactNode;
  articles: articlesWorkspace_articles$key;
  referenceArticles?: articlesWorkspace_articles$key | null;
  canEdit: boolean;
  activeArticleId: string | null;
  articlePath: (id: string) => string;
  listPath: string;
  pathOf: ArticlePathOf;
  fetchKey: number;
  onChanged: () => void;
};

type OrderOverride = {
  base: readonly ArticleListItem[];
  items: ArticleListItem[];
};

export function ArticlesWorkspace({
  scope,
  title,
  subtitle,
  articles: articlesKey,
  referenceArticles: referenceKey,
  canEdit,
  activeArticleId,
  articlePath,
  listPath,
  pathOf,
  fetchKey,
  onChanged,
}: ArticlesWorkspaceProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const reorder = useReorderArticlesMutation();
  const loaded = useFragment(articlesFragment, articlesKey);
  const loadedReferences = useFragment(articlesFragment, referenceKey ?? null);
  const base = useMemo(() => toItems(loaded), [loaded]);
  const references = useMemo(() => toItems(loadedReferences ?? []), [loadedReferences]);
  const [override, setOverride] = useState<OrderOverride | null>(null);
  const [newArticle, setNewArticle] = useState<{ parentId: string | null } | null>(null);
  const articles = override?.base === base ? override.items : base;
  const isPlayerView = scope.kind === ArticleScopeKind.Campaign && !canEdit;
  const candidates = useMemo(() => [...articles, ...references], [articles, references]);

  const move = useCallback(
    (id: string, toIndex: number) => {
      const change = moveAmongSiblings(articles, id, toIndex);

      if (!change) {
        return;
      }

      setOverride({ base, items: applyOrder(articles, change.orderedIds) });
      reorder
        .execute({ ...scopeVariables(scope), parentId: change.parentId, orderedIds: change.orderedIds })
        .then(onChanged)
        .catch((error: unknown) => {
          setOverride(null);
          showError(error);
        });
    },
    [articles, base, onChanged, reorder, scope, showError],
  );

  return (
    <WorkspaceRoot>
      <WorkspaceSidebar aria-labelledby="articles-heading">
        <WorkspaceHeader>
          <Heading level={1} size={HeadingSize.Medium} id="articles-heading">
            {title}
          </Heading>
          <WorkspaceSubtitle>{subtitle}</WorkspaceSubtitle>
        </WorkspaceHeader>
        <ArticleTreePanel
          label={title}
          articles={articles}
          activeId={activeArticleId}
          canEdit={canEdit}
          showStatus={!isPlayerView}
          emptyText={isPlayerView ? t`No NPCs yet.` : t`No articles yet.`}
          onSelect={(id) => void navigate(articlePath(id))}
          onMove={move}
          onNew={() => setNewArticle({ parentId: null })}
        />
      </WorkspaceSidebar>
      <WorkspaceContent>
        {activeArticleId ? (
          <PageQueryBoundary>
            <ArticleDetail
              articleId={activeArticleId}
              fetchKey={fetchKey}
              scope={scope}
              articles={articles}
              candidates={candidates}
              pathOf={pathOf}
              listPath={listPath}
              onChanged={onChanged}
              onCreateChild={(parentId) => setNewArticle({ parentId })}
            />
          </PageQueryBoundary>
        ) : isPlayerView ? (
          <EmptyState
            icon={<VenetianMask />}
            title={articles.length > 0 ? t`Pick an NPC` : t`No NPCs have been revealed yet`}
            description={
              articles.length > 0
                ? t`Choose an NPC in the list to read about them.`
                : t`Your game master decides which NPCs show up here.`
            }
          />
        ) : (
          <EmptyState
            icon={<BookOpen />}
            title={articles.length > 0 ? t`Pick an article` : t`Start with a first article`}
            description={
              articles.length > 0
                ? t`Choose an article in the tree to read or edit it.`
                : t`Articles hold places, people, plots and everything else you write down.`
            }
          />
        )}
      </WorkspaceContent>
      {newArticle && (
        <NewArticleDialog
          scope={scope}
          parents={articles}
          parentId={newArticle.parentId}
          onOpenChange={(open) => !open && setNewArticle(null)}
          onCreated={(article) => {
            setNewArticle(null);
            onChanged();
            void navigate(articlePath(article.id));
          }}
        />
      )}
    </WorkspaceRoot>
  );
}
