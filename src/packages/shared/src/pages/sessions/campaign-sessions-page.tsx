import { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { CalendarDays, Plus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useNavigate, useParams } from 'react-router';

import { Button, ButtonVariant, EmptyState, Heading, HeadingSize } from '@dm-tool/design-system';

import { ArticleCategory } from '../../articles/article-category';
import { useErrorToast } from '../../feedback/use-error-toast';
import { parseLocalDateTime, serializeLocalDateTime } from '../../relay/scalars';
import { AppPath, campaignPath, campaignSessionsPath } from '../../routing/app-path';
import { groupSessions } from '../../sessions/group-sessions';
import { RhythmPanel } from '../../sessions/rhythm-panel';
import { SessionDetail } from '../../sessions/session-detail';
import { SessionList } from '../../sessions/session-list';
import { useCreateSession } from '../../sessions/use-create-session';
import {
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceRoot,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from '../articles/articles-workspace.styled';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignSessionsPageQuery } from './__generated__/campaignSessionsPageQuery.graphql';
import { NewSessionActions, SessionGroup } from './campaign-sessions-page.styled';

type CampaignSessionsProps = {
  campaignId: string;
  sessionId: string | null;
  now: LocalDateTime;
};

function CampaignSessions({ campaignId, sessionId, now }: CampaignSessionsProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const creation = useCreateSession(campaignId);
  const [fetchKey, setFetchKey] = useState(0);
  const data = useLazyLoadQuery<campaignSessionsPageQuery>(
    graphql`
      query campaignSessionsPageQuery($id: ID!, $after: LocalDateTime!) {
        campaign(id: $id) {
          id
          name
          viewerCanEdit
          world {
            worldId
            name
          }
          freeSessionDates(after: $after)
          articles {
            articleId
            name
            category
          }
          sessions {
            id
            title
            status
            date
            ...sessionList_session
            ...sessionDetail_session
          }
          ...rhythmPanel_campaign
        }
        myWorlds {
          id
          name
        }
      }
    `,
    { id: campaignId, after: serializeLocalDateTime(now) },
    { fetchPolicy: 'store-and-network', fetchKey: `${fetchKey}:${sessionId}` },
  );
  const { campaign } = data;
  const refresh = useCallback(() => setFetchKey((key) => key + 1), []);
  const freeDates = useMemo(() => campaign?.freeSessionDates.map(parseLocalDateTime) ?? [], [campaign]);

  const canEdit = campaign?.viewerCanEdit ?? false;
  const create = (date: LocalDateTime | null) => void creation.create(date).catch(showError);

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  const { upcoming, past } = groupSessions(campaign.sessions, now);
  const active = campaign.sessions.find((session) => session.id === sessionId);

  return (
    <WorkspaceRoot>
      <WorkspaceSidebar aria-labelledby="sessions-heading">
        <WorkspaceHeader>
          <Heading level={1} size={HeadingSize.Medium} id="sessions-heading">
            {t`Sessions`}
          </Heading>
          <WorkspaceSubtitle>
            <Link to={campaignPath(campaign.id)}>{campaign.name}</Link>
          </WorkspaceSubtitle>
        </WorkspaceHeader>
        {canEdit && (
          <NewSessionActions>
            <Button
              variant={ButtonVariant.Primary}
              iconStart={<Plus aria-hidden />}
              disabled={creation.isProcessing}
              onClick={() => create(freeDates[0] ?? null)}
            >
              {t`New session`}
            </Button>
            {freeDates.length > 0 && (
              <Button disabled={creation.isProcessing} onClick={() => create(null)}>
                {t`Without a date`}
              </Button>
            )}
          </NewSessionActions>
        )}
        <RhythmPanel
          campaign={campaign}
          freeDates={freeDates}
          isCreating={creation.isProcessing}
          onCreate={create}
          onChanged={refresh}
        />
        {upcoming.length > 0 && (
          <SessionGroup aria-labelledby="upcoming-heading">
            <Heading level={2} size={HeadingSize.Small} id="upcoming-heading">
              {t`Upcoming`}
            </Heading>
            <SessionList label={t`Upcoming`} sessions={upcoming} activeId={sessionId} />
          </SessionGroup>
        )}
        {past.length > 0 && (
          <SessionGroup aria-labelledby="past-heading">
            <Heading level={2} size={HeadingSize.Small} id="past-heading">
              {t`Past`}
            </Heading>
            <SessionList label={t`Past`} sessions={past} activeId={sessionId} />
          </SessionGroup>
        )}
      </WorkspaceSidebar>
      <WorkspaceContent>
        {active ? (
          <SessionDetail
            key={active.id}
            session={active}
            freeDates={freeDates}
            scenes={campaign.articles
              .filter((article) => article.category === ArticleCategory.Scene)
              .map((article) => ({ id: article.articleId, name: article.name }))}
            worlds={data.myWorlds.filter((world) => world.id !== campaign.world.worldId)}
            homeWorldName={campaign.world.name}
            onChanged={refresh}
            onGone={() => void navigate(campaignSessionsPath(campaign.id))}
            onRestored={() => void navigate(campaignSessionsPath(campaign.id, active.id))}
          />
        ) : sessionId ? (
          <EmptyState
            icon={<CalendarDays />}
            title={t`This session no longer exists`}
            action={<Link to={campaignSessionsPath(campaign.id)}>{t`All sessions`}</Link>}
          />
        ) : (
          <EmptyState
            icon={<CalendarDays />}
            title={campaign.sessions.length > 0 ? t`Pick a session` : t`No sessions yet`}
            description={
              campaign.sessions.length > 0
                ? t`Choose a session in the list to see its date and poll.`
                : canEdit
                  ? t`Plan a session on a free date of your rhythm, or let the players vote.`
                  : t`Your game master has not planned a session yet.`
            }
          />
        )}
      </WorkspaceContent>
    </WorkspaceRoot>
  );
}

export function CampaignSessionsPage() {
  const { campaignId = '', sessionId = null } = useParams();
  const [now] = useState(() => LocalDateTime.now().withSecond(0).withNano(0));

  return (
    <PageQueryBoundary>
      <CampaignSessions campaignId={campaignId} sessionId={sessionId} now={now} />
    </PageQueryBoundary>
  );
}
