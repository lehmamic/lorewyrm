import { useLingui } from '@lingui/react/macro';
import { useCallback, useMemo, useState } from 'react';
import { graphql } from 'react-relay';
import { Link, useParams } from 'react-router';

import type { ArticlePathOf } from '../../articles/article-links';
import { ArticleScopeKind } from '../../articles/article-scope';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath, worldPath, worldWikiPath } from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import type { worldWikiPageQuery } from './__generated__/worldWikiPageQuery.graphql';
import { ArticlesWorkspace } from './articles-workspace';

type WorldWikiProps = { worldId: string; articleId: string | null; isCreating: boolean };

function WorldWiki({ worldId, articleId, isCreating }: WorldWikiProps) {
  const { t } = useLingui();
  const [fetchKey, setFetchKey] = useState(0);
  const data = useRevisitedQuery<worldWikiPageQuery>(
    graphql`
      query worldWikiPageQuery($id: ID!) {
        world(id: $id) {
          id
          name
          viewerCanEdit
          articles {
            ...useArticleItems_articles
          }
        }
      }
    `,
    { id: worldId },
    { fetchKey },
  );
  const refresh = useCallback(() => setFetchKey((key) => key + 1), []);
  const scope = useMemo(() => ({ kind: ArticleScopeKind.World, id: worldId }), [worldId]);
  const pathOf = useCallback<ArticlePathOf>(
    (target) => (target.isCampaignArticle ? null : worldWikiPath(worldId, target.id)),
    [worldId],
  );

  if (!data.world) {
    return <ResourceNotFound backTo={AppPath.Worlds} backLabel={t`Back to the worlds`} />;
  }

  return (
    <ArticlesWorkspace
      scope={scope}
      title={t`Wiki`}
      subtitle={<Link to={worldPath(data.world.id)}>{data.world.name}</Link>}
      articles={data.world.articles}
      canEdit={data.world.viewerCanEdit}
      activeArticleId={articleId}
      isCreating={isCreating}
      articlePath={(id, search) => worldWikiPath(worldId, id, search)}
      listPath={(search) => worldWikiPath(worldId, undefined, search)}
      pathOf={pathOf}
      fetchKey={fetchKey}
      onChanged={refresh}
    />
  );
}

export function WorldWikiPage({ isCreating = false }: { isCreating?: boolean }) {
  const { worldId = '', articleId = null } = useParams();

  return (
    <PageQueryBoundary>
      <WorldWiki worldId={worldId} articleId={articleId} isCreating={isCreating} />
    </PageQueryBoundary>
  );
}
