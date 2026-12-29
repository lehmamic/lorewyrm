import { useLingui } from '@lingui/react/macro';
import { graphql } from 'react-relay';
import { useParams } from 'react-router';

import { CampaignMembers } from '../../members/campaign-members';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath } from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignMembersPageQuery } from './__generated__/campaignMembersPageQuery.graphql';

function CampaignMembersContent({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const data = useRevisitedQuery<campaignMembersPageQuery>(
    graphql`
      query campaignMembersPageQuery($id: ID!) {
        campaign(id: $id) {
          id
          name
          ...campaignMembers_campaign
        }
        ...inviteForm_query
      }
    `,
    { id: campaignId },
  );

  if (!data.campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  return (
    <Page title={t`Members`} description={data.campaign.name}>
      <CampaignMembers campaign={data.campaign} query={data} />
    </Page>
  );
}

export function CampaignMembersPage() {
  const { campaignId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignMembersContent key={campaignId} campaignId={campaignId} />
    </PageQueryBoundary>
  );
}
