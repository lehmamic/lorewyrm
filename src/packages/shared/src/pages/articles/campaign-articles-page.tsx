import { useLingui } from '@lingui/react/macro';
import { useCallback, useMemo, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useParams } from 'react-router';

import type { ArticlePathOf } from '../../articles/article-links';
import { ArticleScopeKind } from '../../articles/article-scope';
import { AppPath, campaignArticlesPath, campaignPath, worldWikiPath } from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignArticlesPageQuery } from './__generated__/campaignArticlesPageQuery.graphql';
import { ArticlesWorkspace } from './articles-workspace';

function CampaignArticles({ campaignId, articleId }: { campaignId: string; articleId: string | null }) {
  const { t } = useLingui();
  const [fetchKey, setFetchKey] = useState(0);
  const data = useLazyLoadQuery<campaignArticlesPageQuery>(
    graphql`
      query campaignArticlesPageQuery($id: ID!) {
        campaign(id: $id) {
          id
          name
          viewerCanEdit
          world {
            worldId
            viewerCanView
          }
          articles {
            ...articlesWorkspace_articles
          }
          worldArticles {
            ...articlesWorkspace_articles
          }
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-and-network', fetchKey },
  );
  const refresh = useCallback(() => setFetchKey((key) => key + 1), []);
  const scope = useMemo(() => ({ kind: ArticleScopeKind.Campaign, id: campaignId }), [campaignId]);
  const world = data.campaign?.world;
  const pathOf = useCallback<ArticlePathOf>(
    (target) =>
      target.isCampaignArticle
        ? campaignArticlesPath(campaignId, target.id)
        : world?.viewerCanView
          ? worldWikiPath(world.worldId, target.id)
          : null,
    [campaignId, world],
  );

  if (!data.campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  return (
    <ArticlesWorkspace
      scope={scope}
      title={data.campaign.viewerCanEdit ? t`Articles` : t`NPCs`}
      subtitle={<Link to={campaignPath(data.campaign.id)}>{data.campaign.name}</Link>}
      articles={data.campaign.articles}
      referenceArticles={data.campaign.worldArticles}
      canEdit={data.campaign.viewerCanEdit}
      activeArticleId={articleId}
      articlePath={(id) => campaignArticlesPath(campaignId, id)}
      listPath={campaignArticlesPath(campaignId)}
      pathOf={pathOf}
      fetchKey={fetchKey}
      onChanged={refresh}
    />
  );
}

export function CampaignArticlesPage() {
  const { campaignId = '', articleId = null } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignArticles campaignId={campaignId} articleId={articleId} />
    </PageQueryBoundary>
  );
}
