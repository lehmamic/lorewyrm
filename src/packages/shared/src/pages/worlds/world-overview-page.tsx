import { useLingui } from '@lingui/react/macro';
import { BookOpen, Plus, Settings, Swords } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link, useParams } from 'react-router';

import {
  Badge,
  Button,
  ButtonVariant,
  ContentArea,
  Cover,
  CoverSize,
  EmptyState,
  Heading,
  Text,
  TextColor,
} from '@lorewyrm/design-system';

import { toCoverColor } from '../../appearance/appearance-color';
import { CampaignCard } from '../../campaigns/campaign-card';
import { useCoverUrl } from '../../images/image-url-context';
import { MarkdownText } from '../../markdown/markdown-text';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath, newCampaignPath, worldSettingsPath, worldWikiPath } from '../../routing/app-path';
import { WorldDraftKind } from '../../worlds/world-draft';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { CardGrid, PageSection } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { worldOverviewPageQuery } from './__generated__/worldOverviewPageQuery.graphql';
import { BannerMeta, BannerTitle, OverviewActions, WorldText } from './world-overview-page.styled';

function WorldOverview({ worldId }: { worldId: string }) {
  const { t } = useLingui();
  const data = useRevisitedQuery<worldOverviewPageQuery>(
    graphql`
      query worldOverviewPageQuery($id: ID!) {
        world(id: $id) {
          id
          name
          kind
          description
          settingName
          settingNotes
          viewerCanEdit
          ruleSystem {
            name
          }
          appearance {
            color
            coverImageId
          }
          campaigns {
            id
            ...campaignCard_campaign
          }
          guestCampaigns {
            id
            ...campaignCard_campaign
          }
        }
      }
    `,
    { id: worldId },
  );
  const coverUrl = useCoverUrl(data.world?.appearance.coverImageId);

  if (!data.world) {
    return <ResourceNotFound backTo={AppPath.Worlds} backLabel={t`Back to the worlds`} />;
  }

  const world = data.world;

  return (
    <ContentArea>
      <Cover color={toCoverColor(world.appearance.color)} imageUrl={coverUrl} size={CoverSize.Banner}>
        <BannerTitle>
          <Heading level={1}>{world.name}</Heading>
        </BannerTitle>
        <BannerMeta>
          <Badge>{world.kind === WorldDraftKind.OfficialSetting ? t`Official setting` : t`Own world`}</Badge>
          {world.ruleSystem && <Badge>{world.ruleSystem.name}</Badge>}
        </BannerMeta>
      </Cover>

      <OverviewActions>
        {world.viewerCanEdit && (
          <Button asChild variant={ButtonVariant.Primary} iconStart={<Plus aria-hidden />}>
            <Link to={newCampaignPath(world.id)}>{t`New campaign in this world`}</Link>
          </Button>
        )}
        <Button asChild iconStart={<BookOpen aria-hidden />}>
          <Link to={worldWikiPath(world.id)}>{t`World wiki`}</Link>
        </Button>
        {world.viewerCanEdit && (
          <Button asChild iconStart={<Settings aria-hidden />}>
            <Link to={worldSettingsPath(world.id)}>{t`World settings`}</Link>
          </Button>
        )}
      </OverviewActions>

      {world.description && (
        <WorldText>
          <MarkdownText>{world.description}</MarkdownText>
        </WorldText>
      )}

      {world.settingNotes && (
        <PageSection aria-labelledby="world-setting-notes">
          <Heading level={2} id="world-setting-notes">{t`Setting notes`}</Heading>
          <WorldText>
            <MarkdownText>{world.settingNotes}</MarkdownText>
          </WorldText>
        </PageSection>
      )}

      <PageSection aria-labelledby="world-campaigns">
        <Heading level={2} id="world-campaigns">{t`Campaigns`}</Heading>
        {world.campaigns.length > 0 ? (
          <CardGrid>
            {world.campaigns.map((campaign) => (
              <CampaignCard key={campaign.id} campaign={campaign} />
            ))}
          </CardGrid>
        ) : (
          <EmptyState icon={<Swords />} title={t`No campaigns in this world yet`} />
        )}
      </PageSection>

      {world.guestCampaigns.length > 0 && (
        <PageSection aria-labelledby="world-guests">
          <Heading level={2} id="world-guests">{t`Guest campaigns`}</Heading>
          <Text color={TextColor.Muted}>{t`These campaigns play single sessions in this world.`}</Text>
          <CardGrid>
            {world.guestCampaigns.map((campaign) => (
              <CampaignCard key={campaign.id} campaign={campaign} />
            ))}
          </CardGrid>
        </PageSection>
      )}
    </ContentArea>
  );
}

export function WorldOverviewPage() {
  const { worldId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <WorldOverview worldId={worldId} />
    </PageQueryBoundary>
  );
}
