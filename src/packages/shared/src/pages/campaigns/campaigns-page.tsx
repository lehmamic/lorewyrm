import { useLingui } from '@lingui/react/macro';
import { Plus, Swords } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import { Button, ButtonVariant, Cover, CoverSize, EmptyState, Heading } from '@lorewyrm/design-system';

import { toCoverColor } from '../../appearance/appearance-color';
import { CampaignCard } from '../../campaigns/campaign-card';
import { groupByWorld } from '../../campaigns/group-by-world';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath } from '../../routing/app-path';
import { CardGrid, Page, PageSection } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignsPageQuery } from './__generated__/campaignsPageQuery.graphql';
import { WorldGroupHeading } from './campaigns-page.styled';

function CampaignList() {
  const { t } = useLingui();
  const data = useRevisitedQuery<campaignsPageQuery>(
    graphql`
      query campaignsPageQuery {
        myCampaigns {
          id
          world {
            worldId
            name
            appearance {
              color
            }
          }
          ...campaignCard_campaign
        }
      }
    `,
    {},
  );

  if (data.myCampaigns.length === 0) {
    return (
      <EmptyState
        icon={<Swords />}
        title={t`No campaigns yet`}
        description={t`Start a campaign or a one-shot in one of your worlds.`}
        action={
          <Button asChild variant={ButtonVariant.Primary}>
            <Link to={AppPath.NewCampaign}>{t`New campaign`}</Link>
          </Button>
        }
      />
    );
  }

  return groupByWorld(data.myCampaigns).map((group) => (
    <PageSection key={group.world.worldId} aria-labelledby={`world-${group.world.worldId}`}>
      <WorldGroupHeading>
        <Cover color={toCoverColor(group.world.appearance.color)} size={CoverSize.Dot} />
        <Heading level={2} id={`world-${group.world.worldId}`}>
          {group.world.name}
        </Heading>
      </WorldGroupHeading>
      <CardGrid>
        {group.campaigns.map((campaign) => (
          <CampaignCard key={campaign.id} campaign={campaign} />
        ))}
      </CardGrid>
    </PageSection>
  ));
}

export function CampaignsPage() {
  const { t } = useLingui();

  return (
    <Page
      title={t`Campaigns`}
      description={t`All campaigns you lead or play in, grouped by world.`}
      actions={
        <Button asChild variant={ButtonVariant.Primary} iconStart={<Plus aria-hidden />}>
          <Link to={AppPath.NewCampaign}>{t`New campaign`}</Link>
        </Button>
      }
    >
      <PageQueryBoundary>
        <CampaignList />
      </PageQueryBoundary>
    </Page>
  );
}
