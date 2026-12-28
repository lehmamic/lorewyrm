import { useLingui } from '@lingui/react/macro';
import { BookOpen, Waypoints } from 'lucide-react';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { useNavigate } from 'react-router';

import {
  EmptyState,
  Heading,
  HeadingSize,
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceLayout,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from '@lorewyrm/design-system';

import type { useArticleItems_articles$key } from '../../articles/__generated__/useArticleItems_articles.graphql';
import { ArticleCategory, isCampaignNpc } from '../../articles/article-category';
import type { ArticlePathOf } from '../../articles/article-links';
import type { ArticleListItem } from '../../articles/article-list-item';
import { type ArticleScope, scopeVariables } from '../../articles/article-scope';
import { ArticleStatusFilter, matchesStatusFilter, statusFilterParameter } from '../../articles/article-status-filter';
import { applyOrder, filterTree, moveAmongSiblings } from '../../articles/article-tree';
import { ArticleTreePanel } from '../../articles/article-tree-panel';
import { NewArticleDialog } from '../../articles/new-article-dialog';
import { useArticleItems } from '../../articles/use-article-items';
import { useReorderArticlesMutation } from '../../articles/use-reorder-articles-mutation';
import { useSceneLinks } from '../../articles/use-scene-links';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useRefreshLinks } from '../../links/link-index-context';
import { withSearch } from '../../routing/app-path';
import { type UrlSchema, urlSearchOf, useUrlState } from '../../routing/url-state';
import { PageQueryBoundary } from '../page-query-boundary';
import type { articlesWorkspace_sceneLinks$key } from './__generated__/articlesWorkspace_sceneLinks.graphql';
import { ArticleDetail } from './article-detail';

const sceneLinksFragment = graphql`
  fragment articlesWorkspace_sceneLinks on SceneLink @relay(plural: true) {
    sourceId
    targetId
    condition
  }
`;

const treeSchema: UrlSchema<{ status: ArticleStatusFilter }> = { status: statusFilterParameter };

export type ArticlesWorkspaceProps = {
  scope: ArticleScope;
  title: string;
  subtitle: ReactNode;
  articles: useArticleItems_articles$key;
  referenceArticles?: useArticleItems_articles$key | null;
  sceneLinks?: articlesWorkspace_sceneLinks$key | null;
  treeOf?: (articles: readonly ArticleListItem[]) => ArticleListItem[];
  isStoryline?: boolean;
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
  sceneLinks: sceneLinksKey,
  treeOf,
  isStoryline = false,
  canEdit,
  activeArticleId,
  articlePath,
  listPath,
  pathOf,
  fetchKey,
  onChanged: onArticlesChanged,
}: ArticlesWorkspaceProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const refreshLinks = useRefreshLinks();
  const onChanged = useCallback(() => {
    onArticlesChanged();
    refreshLinks();
  }, [onArticlesChanged, refreshLinks]);
  const reorder = useReorderArticlesMutation();
  const loadedLinks = useFragment(sceneLinksFragment, sceneLinksKey ?? null);
  const base = useArticleItems(articlesKey);
  const references = useArticleItems(referenceKey);
  const [override, setOverride] = useState<OrderOverride | null>(null);
  const [newArticle, setNewArticle] = useState<{ parentId: string | null; category?: ArticleCategory } | null>(null);
  const articles = override?.base === base ? override.items : base;
  const baseLinks = useMemo(
    () => (loadedLinks ?? []).map((link) => ({ ...link, condition: link.condition ?? null })),
    [loadedLinks],
  );
  const scenes = useSceneLinks(scope.id, baseLinks);
  const treeArticles = useMemo(() => (treeOf ? treeOf(articles) : articles), [articles, treeOf]);
  const treeIds = useMemo(() => new Set(treeArticles.map((article) => article.id)), [treeArticles]);
  const [urlState, changeUrlState] = useUrlState(treeSchema);
  const statusFilter = canEdit ? urlState.status : ArticleStatusFilter.All;
  const search = urlSearchOf(treeSchema, { status: statusFilter });
  const filteredPath = useCallback((id: string) => withSearch(articlePath(id), search), [articlePath, search]);
  const shown = useMemo(
    () => filterTree(treeArticles, (article) => matchesStatusFilter(article.status, statusFilter)),
    [statusFilter, treeArticles],
  );
  const shownIds = useMemo(() => new Set(shown.articles.map((article) => article.id)), [shown]);
  const treePathOf = useCallback<ArticlePathOf>(
    (target) => (treeIds.has(target.id) && !isCampaignNpc(target) ? filteredPath(target.id) : pathOf(target)),
    [filteredPath, pathOf, treeIds],
  );
  const candidates = useMemo(() => [...articles, ...references], [articles, references]);

  const move = useCallback(
    (id: string, toIndex: number) => {
      const change = moveAmongSiblings(articles, id, toIndex, shownIds);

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
    [articles, base, onChanged, reorder, scope, showError, shownIds],
  );

  return (
    <WorkspaceLayout>
      <WorkspaceSidebar aria-labelledby="articles-heading">
        <WorkspaceHeader>
          <Heading level={1} size={HeadingSize.Medium} id="articles-heading">
            {title}
          </Heading>
          <WorkspaceSubtitle>{subtitle}</WorkspaceSubtitle>
        </WorkspaceHeader>
        <ArticleTreePanel
          label={title}
          articles={shown.articles}
          mutedIds={shown.mutedIds}
          hasArticles={treeArticles.length > 0}
          statusFilter={statusFilter}
          onStatusFilterChange={(status) => changeUrlState({ status })}
          activeId={activeArticleId}
          canEdit={canEdit}
          onSelect={(id) => {
            const article = treeArticles.find((candidate) => candidate.id === id);
            void navigate((article && treePathOf(article)) ?? filteredPath(id));
          }}
          onMove={move}
          newLabel={isStoryline ? t`New plot` : t`New article`}
          emptyText={isStoryline ? t`No plots yet.` : t`No articles yet.`}
          onNew={() => setNewArticle({ parentId: null, category: isStoryline ? ArticleCategory.Plot : undefined })}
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
              scenes={canEdit ? scenes : undefined}
              pathOf={treePathOf}
              listPath={withSearch(listPath, search)}
              onChanged={onChanged}
              onCreateChild={(parentId, category) => setNewArticle({ parentId, category })}
            />
          </PageQueryBoundary>
        ) : (
          <EmptyState
            icon={isStoryline ? <Waypoints /> : <BookOpen />}
            title={
              treeArticles.length > 0
                ? t`Pick an article`
                : !canEdit
                  ? t`No articles have been published yet`
                  : isStoryline
                    ? t`Start with a first plot`
                    : t`Start with a first article`
            }
            description={
              treeArticles.length > 0
                ? canEdit
                  ? t`Choose an article in the tree to read or edit it.`
                  : t`Choose an article in the tree to read it.`
                : !canEdit
                  ? t`Your game master decides which articles show up here.`
                  : isStoryline
                    ? t`A plot holds scenes and side plots. Arcs and phases are plots too.`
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
          category={newArticle.category}
          onOpenChange={(open) => !open && setNewArticle(null)}
          onCreated={(article) => {
            setNewArticle(null);
            onChanged();
            const isInTree = !treeOf || treeOf([...articles, article]).some(({ id }) => id === article.id);
            void navigate((isInTree ? articlePath(article.id) : pathOf(article)) ?? listPath);
          }}
        />
      )}
    </WorkspaceLayout>
  );
}
