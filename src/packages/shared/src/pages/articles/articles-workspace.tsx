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
import { NewArticle } from '../../articles/new-article';
import { withoutPlayed } from '../../articles/played-scenes';
import { useArticleItems } from '../../articles/use-article-items';
import { useReorderArticlesMutation } from '../../articles/use-reorder-articles-mutation';
import { useSceneLinks } from '../../articles/use-scene-links';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useRefreshLinks } from '../../links/link-index-context';
import { newEntryPath } from '../../new-entry/new-entry-url';
import { PlayedFilter, playedSchema } from '../../played/played-filter';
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

const treeSchema: UrlSchema<{ played: PlayedFilter; status: ArticleStatusFilter }> = {
  ...playedSchema,
  status: statusFilterParameter,
};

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
  isCreating: boolean;
  articlePath: (id: string, search: string) => string;
  listPath: (search: string) => string;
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
  isCreating,
  articlePath: articlePathWith,
  listPath: listPathWith,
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
  const articles = override?.base === base ? override.items : base;
  const baseLinks = useMemo(
    () => (loadedLinks ?? []).map((link) => ({ ...link, condition: link.condition ?? null })),
    [loadedLinks],
  );
  const scenes = useSceneLinks(scope.id, baseLinks);
  const treeArticles = useMemo(() => (treeOf ? treeOf(articles) : articles), [articles, treeOf]);
  const treeIds = useMemo(() => new Set(treeArticles.map((article) => article.id)), [treeArticles]);
  const [urlState, changeUrlState] = useUrlState(treeSchema);
  const hidesPlayed = urlState.played === PlayedFilter.Hide;
  const statusFilter = canEdit ? urlState.status : ArticleStatusFilter.All;
  const hasPlayable = canEdit && treeArticles.some((article) => article.isPlayed !== null);
  const shown = useMemo(
    () =>
      filterTree(hasPlayable && hidesPlayed ? withoutPlayed(treeArticles) : treeArticles, (article) =>
        matchesStatusFilter(article.status, statusFilter),
      ),
    [hasPlayable, hidesPlayed, statusFilter, treeArticles],
  );
  const shownIds = useMemo(() => new Set(shown.articles.map((article) => article.id)), [shown]);
  const search = urlSearchOf(treeSchema, { played: urlState.played, status: statusFilter });
  const articlePath = useCallback((id: string) => articlePathWith(id, search), [articlePathWith, search]);
  const listPath = listPathWith(search);
  const noMatchText = () => {
    if (statusFilter !== ArticleStatusFilter.All) {
      return t`No article matches.`;
    }

    return isStoryline ? t`Every plot has been played.` : t`Everything here has been played.`;
  };
  const treePathOf = useCallback<ArticlePathOf>(
    (target) => (treeIds.has(target.id) && !isCampaignNpc(target) ? articlePath(target.id) : pathOf(target)),
    [articlePath, pathOf, treeIds],
  );
  const createdPath = (article: ArticleListItem) => {
    const unfilteredSearch = urlSearchOf(treeSchema, { ...urlState, status: ArticleStatusFilter.All });
    const isInTree = !treeOf || treeOf([...articles, article]).some(({ id }) => id === article.id);

    return (isInTree ? articlePathWith(article.id, unfilteredSearch) : pathOf(article)) ?? listPath;
  };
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
          allArticles={articles}
          mutedIds={shown.mutedIds}
          statusFilter={canEdit && treeArticles.length > 0 ? statusFilter : null}
          onStatusFilterChange={(status) => changeUrlState({ status })}
          playedFilter={
            hasPlayable
              ? {
                  hidesPlayed,
                  onChange: (hides) => changeUrlState({ played: hides ? PlayedFilter.Hide : PlayedFilter.Show }),
                }
              : null
          }
          noMatch={
            treeArticles.length > 0
              ? {
                  text: noMatchText(),
                  showAllLabel: isStoryline ? t`Show all plots` : t`Show all articles`,
                  onShowAll: () => changeUrlState({ played: PlayedFilter.Show, status: ArticleStatusFilter.All }),
                }
              : null
          }
          activeId={activeArticleId}
          canEdit={canEdit}
          onSelect={(id) => {
            const article = treeArticles.find((candidate) => candidate.id === id);
            void navigate((article && treePathOf(article)) ?? articlePath(id));
          }}
          onMove={move}
          newLabel={isStoryline ? t`New plot` : t`New article`}
          emptyText={isStoryline ? t`No plots yet.` : t`No articles yet.`}
          onNew={() => void navigate(newEntryPath(listPathWith(''), {}, search))}
        />
      </WorkspaceSidebar>
      <WorkspaceContent>
        {isCreating && canEdit ? (
          <NewArticle
            scope={scope}
            defaultCategory={isStoryline ? ArticleCategory.Plot : ArticleCategory.General}
            articles={articles}
            candidates={candidates}
            createdPath={createdPath}
            onChanged={onChanged}
            onCancel={(parent) => void navigate((parent && treePathOf(parent)) ?? listPath)}
          />
        ) : activeArticleId ? (
          <PageQueryBoundary>
            <ArticleDetail
              articleId={activeArticleId}
              fetchKey={fetchKey}
              scope={scope}
              articles={articles}
              candidates={candidates}
              scenes={canEdit ? scenes : undefined}
              pathOf={treePathOf}
              listPath={listPath}
              onChanged={onChanged}
              onCreateChild={(parentId, category) =>
                void navigate(
                  newEntryPath(listPathWith(''), { parentId, category: category ?? ArticleCategory.General }, search),
                )
              }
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
    </WorkspaceLayout>
  );
}
