import { useLingui } from '@lingui/react/macro';
import { useCallback, useState } from 'react';
import { graphql } from 'react-relay';
import { useParams } from 'react-router';

import { isCampaignNpc } from '../../articles/article-category';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath, campaignArticlesPath } from '../../routing/app-path';
import { Redirect } from '../../routing/redirect';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignNpcsPageQuery } from './__generated__/campaignNpcsPageQuery.graphql';
import { NpcsWorkspace } from './npcs-workspace';

type CampaignNpcsProps = { campaignId: string; articleId: string | null; isCreating: boolean };

function CampaignNpcs({ campaignId, articleId, isCreating }: CampaignNpcsProps) {
  const { t } = useLingui();
  const [fetchKey, setFetchKey] = useState(0);
  const { campaign } = useRevisitedQuery<campaignNpcsPageQuery>(
    graphql`
      query campaignNpcsPageQuery($id: ID!) {
        campaign(id: $id) {
          id
          articles {
            articleId
            category
            isCampaignArticle
          }
          ...npcsWorkspace_campaign
        }
      }
    `,
    { id: campaignId },
    { fetchKey },
  );
  const refresh = useCallback(() => setFetchKey((key) => key + 1), []);

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  const active = campaign.articles.find((article) => article.articleId === articleId);

  if (active && !isCampaignNpc(active)) {
    return <Redirect to={campaignArticlesPath(campaignId, active.articleId)} />;
  }

  return (
    <NpcsWorkspace
      key={campaignId}
      campaign={campaign}
      activeId={articleId}
      isCreating={isCreating}
      fetchKey={fetchKey}
      onChanged={refresh}
    />
  );
}

export function CampaignNpcsPage({ isCreating = false }: { isCreating?: boolean }) {
  const { campaignId = '', articleId = null } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignNpcs campaignId={campaignId} articleId={articleId} isCreating={isCreating} />
    </PageQueryBoundary>
  );
}
