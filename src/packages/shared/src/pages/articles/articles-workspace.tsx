import { useLingui } from '@lingui/react/macro';
import { BookOpen, VenetianMask, Waypoints } from 'lucide-react';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { useNavigate } from 'react-router';

import { EmptyState, Heading, HeadingSize } from '@dm-tool/design-system';

import { ArticleCategory } from '../../articles/article-category';
import type { ArticlePathOf } from '../../articles/article-links';
import type { ArticleListItem } from '../../articles/article-list-item';
import { type ArticleScope, ArticleScopeKind, scopeVariables } from '../../articles/article-scope';
import { applyOrder, moveAmongSiblings } from '../../articles/article-tree';
import { ArticleTreePanel } from '../../articles/article-tree-panel';
import { NewArticleDialog } from '../../articles/new-article-dialog';
import { useReorderArticlesMutation } from '../../articles/use-reorder-articles-mutation';
import { useSceneLinks } from '../../articles/use-scene-links';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useRefreshLinks } from '../../links/link-index-context';
import { PageQueryBoundary } from '../page-query-boundary';
import {
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceRoot,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from '../workspace.styled';
import type { articlesWorkspace_articles$key } from './__generated__/articlesWorkspace_articles.graphql';
import type { articlesWorkspace_sceneLinks$key } from './__generated__/articlesWorkspace_sceneLinks.graphql';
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

const sceneLinksFragment = graphql`
  fragment articlesWorkspace_sceneLinks on SceneLink @relay(plural: true) {
    sourceId
    targetId
    condition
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
  sceneLinks?: articlesWorkspace_sceneLinks$key | null;
  treeOf?: (articles: readonly ArticleListItem[]) => ArticleListItem[];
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
  const loaded = useFragment(articlesFragment, articlesKey);
  const loadedReferences = useFragment(articlesFragment, referenceKey ?? null);
  const loadedLinks = useFragment(sceneLinksFragment, sceneLinksKey ?? null);
  const base = useMemo(() => toItems(loaded), [loaded]);
  const references = useMemo(() => toItems(loadedReferences ?? []), [loadedReferences]);
  const [override, setOverride] = useState<OrderOverride | null>(null);
  const [newArticle, setNewArticle] = useState<{ parentId: string | null; category?: ArticleCategory } | null>(null);
  const articles = override?.base === base ? override.items : base;
  const isPlayerView = scope.kind === ArticleScopeKind.Campaign && !canEdit;
  const baseLinks = useMemo(
    () => (loadedLinks ?? []).map((link) => ({ ...link, condition: link.condition ?? null })),
    [loadedLinks],
  );
  const { links, changeTransitions, restoreTransition } = useSceneLinks(scope.id, baseLinks);
  const treeArticles = useMemo(() => (treeOf ? treeOf(articles) : articles), [articles, treeOf]);
  const treeIds = useMemo(() => new Set(treeArticles.map((article) => article.id)), [treeArticles]);
  const treePathOf = useCallback<ArticlePathOf>(
    (target) => (treeIds.has(target.id) ? articlePath(target.id) : pathOf(target)),
    [articlePath, pathOf, treeIds],
  );
  const candidates = useMemo(() => [...articles, ...references], [articles, references]);

  const move = useCallback(
    (id: string, toIndex: number) => {
      const change = moveAmongSiblings(articles, id, toIndex, treeIds);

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
    [articles, base, onChanged, reorder, scope, showError, treeIds],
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
          articles={treeArticles}
          activeId={activeArticleId}
          canEdit={canEdit}
          showStatus={!isPlayerView}
          onSelect={(id) => void navigate(articlePath(id))}
          onMove={move}
          newLabel={treeOf ? t`New plot` : t`New article`}
          emptyText={treeOf ? t`No plots yet.` : isPlayerView ? t`No NPCs yet.` : t`No articles yet.`}
          onNew={() => setNewArticle({ parentId: null, category: treeOf ? ArticleCategory.Plot : undefined })}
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
              sceneLinks={links}
              onChangeTransitions={changeTransitions}
              onRestoreTransition={restoreTransition}
              pathOf={treePathOf}
              listPath={listPath}
              onChanged={onChanged}
              onCreateChild={(parentId, category) => setNewArticle({ parentId, category })}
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
            icon={treeOf ? <Waypoints /> : <BookOpen />}
            title={
              treeArticles.length > 0
                ? t`Pick an article`
                : treeOf
                  ? t`Start with a first plot`
                  : t`Start with a first article`
            }
            description={
              treeArticles.length > 0
                ? t`Choose an article in the tree to read or edit it.`
                : treeOf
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
    </WorkspaceRoot>
  );
}
