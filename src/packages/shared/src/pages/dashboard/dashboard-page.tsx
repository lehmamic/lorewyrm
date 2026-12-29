import { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { CalendarDays, Globe, Plus, Swords } from 'lucide-react';
import { useRef } from 'react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import {
  Button,
  ButtonVariant,
  Card,
  CardContent,
  EmptyState,
  Heading,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';

import { CampaignCard } from '../../campaigns/campaign-card';
import { CampaignRole } from '../../campaigns/use-campaign-labels';
import { InvitationCard } from '../../members/invitation-card';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath } from '../../routing/app-path';
import { useSession } from '../../session/session-context';
import { NewSessionLogs } from '../../session-logs/new-session-logs';
import { groupSessions } from '../../sessions/group-sessions';
import { SessionList } from '../../sessions/session-list';
import { StudioDownloadBanner } from '../../studio-download/studio-download-banner';
import { WorldCard } from '../../worlds/world-card';
import { CardGrid, Page, PageSection } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { dashboardPageQuery } from './__generated__/dashboardPageQuery.graphql';

const visibleSessions = 5;
const visibleLogs = 5;

function DashboardContent() {
  const { t } = useLingui();
  const data = useRevisitedQuery<dashboardPageQuery>(
    graphql`
      query dashboardPageQuery {
        myCampaigns {
          id
          viewerRole
          ...campaignCard_campaign
        }
        myWorlds {
          id
          ...worldCard_world
        }
        mySessions {
          id
          status
          date
          ...sessionList_session
        }
        newSessionLogs(first: 6) {
          ...newSessionLogs_log
        }
        myInvitations {
          token
          ...invitationCard_invitation
        }
      }
    `,
    {},
  );

  const { upcoming } = groupSessions(data.mySessions, LocalDateTime.now());
  const leading = data.myCampaigns.filter((campaign) => campaign.viewerRole === CampaignRole.GameMaster);
  const playing = data.myCampaigns.filter((campaign) => campaign.viewerRole === CampaignRole.Player);

  const invitations = data.myInvitations.length > 0 && (
    <PageSection aria-labelledby="dashboard-invitations">
      <Heading level={2} id="dashboard-invitations">{t`Invitations`}</Heading>
      <CardGrid>
        {data.myInvitations.map((invitation) => (
          <InvitationCard key={invitation.token} invitation={invitation} headingLevel={3} />
        ))}
      </CardGrid>
    </PageSection>
  );

  if (data.myCampaigns.length === 0 && data.myWorlds.length === 0) {
    return (
      <>
        {invitations}
        <EmptyState
          icon={<Swords />}
          title={t`Start your first campaign`}
          description={t`Pick a world or an official setting, name your campaign and set the rhythm of your sessions.`}
          action={
            <Button asChild variant={ButtonVariant.Primary}>
              <Link to={AppPath.NewCampaign}>{t`New campaign`}</Link>
            </Button>
          }
        />
      </>
    );
  }

  return (
    <>
      {invitations}

      <PageSection aria-labelledby="dashboard-upcoming">
        <Heading level={2} id="dashboard-upcoming">{t`Upcoming sessions`}</Heading>
        <Card>
          <CardContent>
            {upcoming.length > 0 ? (
              <SessionList label={t`Upcoming sessions`} sessions={upcoming.slice(0, visibleSessions)} showCampaign />
            ) : (
              <EmptyState
                icon={<CalendarDays />}
                title={t`No sessions planned yet`}
                description={t`Sessions and date polls from your campaign rhythm will show up here.`}
              />
            )}
          </CardContent>
        </Card>
      </PageSection>

      {data.newSessionLogs.length > 0 && (
        <PageSection aria-labelledby="dashboard-new-logs">
          <Heading level={2} id="dashboard-new-logs">{t`New session logs`}</Heading>
          <Card>
            <CardContent>
              <NewSessionLogs label={t`New session logs`} logs={data.newSessionLogs.slice(0, visibleLogs)} />
              {data.newSessionLogs.length > visibleLogs && (
                <Text size={TextSize.Small} color={TextColor.Muted}>
                  {t`Only the newest ${visibleLogs} are shown. The others are in their sessions.`}
                </Text>
              )}
            </CardContent>
          </Card>
        </PageSection>
      )}

      <PageSection aria-labelledby="dashboard-worlds">
        <Heading level={2} id="dashboard-worlds">{t`Worlds`}</Heading>
        {data.myWorlds.length > 0 ? (
          <CardGrid>
            {data.myWorlds.map((world) => (
              <WorldCard key={world.id} world={world} />
            ))}
          </CardGrid>
        ) : (
          <EmptyState icon={<Globe />} title={t`No worlds yet`} />
        )}
      </PageSection>

      {leading.length > 0 && (
        <PageSection aria-labelledby="dashboard-leading">
          <Heading level={2} id="dashboard-leading">{t`I lead`}</Heading>
          <CardGrid>
            {leading.map((campaign) => (
              <CampaignCard key={campaign.id} campaign={campaign} />
            ))}
          </CardGrid>
        </PageSection>
      )}

      {playing.length > 0 && (
        <PageSection aria-labelledby="dashboard-playing">
          <Heading level={2} id="dashboard-playing">{t`I play in`}</Heading>
          <CardGrid>
            {playing.map((campaign) => (
              <CampaignCard key={campaign.id} campaign={campaign} />
            ))}
          </CardGrid>
        </PageSection>
      )}
    </>
  );
}

export function DashboardPage() {
  const { t } = useLingui();
  const { user } = useSession();
  const name = user.displayName;
  const headingRef = useRef<HTMLHeadingElement>(null);

  return (
    <Page
      headingRef={headingRef}
      title={t`Welcome, ${name}`}
      description={t`Your worlds, campaigns and next sessions at a glance.`}
      actions={
        <>
          <Button asChild iconStart={<Globe aria-hidden />}>
            <Link to={AppPath.NewWorld}>{t`New world`}</Link>
          </Button>
          <Button asChild variant={ButtonVariant.Primary} iconStart={<Plus aria-hidden />}>
            <Link to={AppPath.NewCampaign}>{t`New campaign`}</Link>
          </Button>
        </>
      }
    >
      <StudioDownloadBanner onDismissed={() => headingRef.current?.focus({ preventScroll: true })} />
      <PageQueryBoundary>
        <DashboardContent />
      </PageQueryBoundary>
    </Page>
  );
}
