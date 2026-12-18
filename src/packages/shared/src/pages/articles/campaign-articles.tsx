import { useLingui } from '@lingui/react/macro';
import { Lock } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link } from 'react-router';

import { EmptyState } from '@dm-tool/design-system';

import type { ArticlePathOf } from '../../articles/article-links';
import { ArticleScopeKind } from '../../articles/article-scope';
import { storylineArticles } from '../../articles/storyline-tree';
import { AppPath, campaignArticlesPath, campaignPath, campaignPlanPath, worldWikiPath } from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageRoot } from '../page.styled';
import type { campaignArticlesQuery } from './__generated__/campaignArticlesQuery.graphql';
import { ArticlesWorkspace } from './articles-workspace';
import { CampaignArticlesMode } from './campaign-articles-mode';

export type CampaignArticlesProps = {
  campaignId: string;
  articleId: string | null;
  mode: CampaignArticlesMode;
};

export function CampaignArticles({ campaignId, articleId, mode }: CampaignArticlesProps) {
  const { t } = useLingui();
  const isPlan = mode === CampaignArticlesMode.Plan;
  const listPath = isPlan ? campaignPlanPath : campaignArticlesPath;
  const [fetchKey, setFetchKey] = useState(0);
  const data = useLazyLoadQuery<campaignArticlesQuery>(
    graphql`
      query campaignArticlesQuery($id: ID!) {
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
          sceneTransitions {
            ...articlesWorkspace_sceneLinks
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

  if (!data.campaign.viewerCanEdit) {
    return (
      <PageRoot>
        <EmptyState
          icon={<Lock />}
          title={
            isPlan ? t`Only the game masters plan the campaign` : t`Only the game masters see the campaign articles`
          }
          action={<Link to={campaignPath(data.campaign.id)}>{t`Back to the campaign`}</Link>}
        />
      </PageRoot>
    );
  }

  return (
    <ArticlesWorkspace
      key={campaignId}
      scope={scope}
      title={isPlan ? t`Plan` : t`Articles`}
      subtitle={<Link to={campaignPath(data.campaign.id)}>{data.campaign.name}</Link>}
      articles={data.campaign.articles}
      sceneLinks={data.campaign.sceneTransitions}
      treeOf={isPlan ? storylineArticles : undefined}
      referenceArticles={data.campaign.worldArticles}
      canEdit={data.campaign.viewerCanEdit}
      activeArticleId={articleId}
      articlePath={(id) => listPath(campaignId, id)}
      listPath={listPath(campaignId)}
      pathOf={pathOf}
      fetchKey={fetchKey}
      onChanged={refresh}
    />
  );
}
