import { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { CalendarDays, Plus } from 'lucide-react';
import { type ReactNode, startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useNavigate, useParams } from 'react-router';

import {
  Button,
  ButtonVariant,
  EmptyState,
  Heading,
  HeadingSize,
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceLayout,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from '@lorewyrm/design-system';

import { ArticleCategory } from '../../articles/article-category';
import { NewEntryForm } from '../../new-entry/new-entry-form';
import { newEntryPath, withoutDate } from '../../new-entry/new-entry-url';
import { usePlayedFilter } from '../../played/use-played-filter';
import { parseLocalDateTime, serializeLocalDateTime } from '../../relay/scalars';
import { AppPath, campaignPath, campaignSessionsPath } from '../../routing/app-path';
import { currentMinute } from '../../sessions/current-minute';
import { groupSessions } from '../../sessions/group-sessions';
import { NewSession } from '../../sessions/new-session';
import { RhythmPanel } from '../../sessions/rhythm-panel';
import { SessionDetail } from '../../sessions/session-detail';
import { SessionList } from '../../sessions/session-list';
import { useVisitKey } from '../../side-tools/use-visit-key';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignSessionsPageQuery } from './__generated__/campaignSessionsPageQuery.graphql';
import { NewSessionActions, SessionGroup } from './campaign-sessions-page.styled';

// Keeps the moment while the form loads, so that it does not ask for ever new dates
function NewSessionBoundary({ children }: { children: (now: LocalDateTime) => ReactNode }) {
  const [now] = useState(currentMinute);

  return (
    <NewEntryForm>
      <PageQueryBoundary>{children(now)}</PageQueryBoundary>
    </NewEntryForm>
  );
}

type CampaignSessionsProps = {
  campaignId: string;
  sessionId: string | null;
  isCreating: boolean;
  isWritingLog: boolean;
  now: LocalDateTime;
  onNowChanged: (now: LocalDateTime) => void;
};

function CampaignSessions({
  campaignId,
  sessionId,
  isCreating,
  isWritingLog,
  now,
  onNowChanged,
}: CampaignSessionsProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const visitKey = useVisitKey();
  const { search } = usePlayedFilter();
  const newSessionPath = (date?: string) => newEntryPath(campaignSessionsPath(campaignId), { date }, search);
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
            searchTexts
            category
            isPlayed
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
    { fetchPolicy: 'store-and-network', fetchKey: `${fetchKey}:${visitKey}` },
  );
  const { campaign } = data;
  const freeDates = useMemo(() => campaign?.freeSessionDates.map(parseLocalDateTime) ?? [], [campaign]);

  const canEdit = campaign?.viewerCanEdit ?? false;
  const renewFreeDates = useCallback(() => {
    // Not rounded to the minute: Relay merges a request into a pending one with equal variables.
    const current = LocalDateTime.now();

    if (freeDates[0] !== undefined && !freeDates[0].isAfter(current)) {
      startTransition(() => onNowChanged(current));
    }
  }, [freeDates, onNowChanged]);

  const refresh = useCallback(() => {
    startTransition(() => {
      setFetchKey((key) => key + 1);
      renewFreeDates();
    });
  }, [renewFreeDates]);

  useEffect(() => {
    const renewWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        renewFreeDates();
      }
    };

    document.addEventListener('visibilitychange', renewWhenVisible);
    return () => document.removeEventListener('visibilitychange', renewWhenVisible);
  }, [renewFreeDates]);

  const openFormOnFreeDate = (date: LocalDateTime) => {
    if (date.isAfter(currentMinute())) {
      void navigate(newSessionPath(serializeLocalDateTime(date)));
    } else {
      renewFreeDates();
    }
  };

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  const { upcoming, past } = groupSessions(campaign.sessions, now);
  const active = campaign.sessions.find((session) => session.id === sessionId);

  const scenes = campaign.articles
    .filter((article) => article.category === ArticleCategory.Scene)
    .map((article) => ({
      id: article.articleId,
      name: article.name,
      searchTexts: article.searchTexts,
      isPlayed: article.isPlayed === true,
    }));
  const worlds = data.myWorlds.filter((world) => world.id !== campaign.world.worldId);

  return (
    <WorkspaceLayout>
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
            <Button asChild variant={ButtonVariant.Primary} iconStart={<Plus aria-hidden />}>
              <Link to={newSessionPath()}>{t`New session`}</Link>
            </Button>
            {freeDates.length > 0 && (
              <Button asChild>
                <Link to={newSessionPath(withoutDate)}>{t`Without a date`}</Link>
              </Button>
            )}
          </NewSessionActions>
        )}
        <RhythmPanel campaign={campaign} freeDates={freeDates} onCreate={openFormOnFreeDate} onChanged={refresh} />
        {upcoming.length > 0 && (
          <SessionGroup aria-labelledby="upcoming-heading">
            <Heading level={2} size={HeadingSize.Small} id="upcoming-heading">
              {t`Upcoming`}
            </Heading>
            <SessionList label={t`Upcoming`} sessions={upcoming} activeId={sessionId} search={search} />
          </SessionGroup>
        )}
        {past.length > 0 && (
          <SessionGroup aria-labelledby="past-heading">
            <Heading level={2} size={HeadingSize.Small} id="past-heading">
              {t`Past`}
            </Heading>
            <SessionList label={t`Past`} sessions={past} activeId={sessionId} search={search} />
          </SessionGroup>
        )}
      </WorkspaceSidebar>
      <WorkspaceContent>
        {isCreating && canEdit ? (
          <NewSessionBoundary>
            {(after) => (
              <NewSession
                campaignId={campaign.id}
                now={after}
                scenes={scenes}
                worlds={worlds}
                homeWorldName={campaign.world.name}
                onChanged={refresh}
              />
            )}
          </NewSessionBoundary>
        ) : active ? (
          <SessionDetail
            key={active.id}
            session={active}
            freeDates={freeDates}
            scenes={scenes}
            worlds={worlds}
            isWritingLog={isWritingLog}
            homeWorldName={campaign.world.name}
            onChanged={refresh}
            onGone={() => void navigate(campaignSessionsPath(campaign.id, undefined, search))}
            onRestored={() => void navigate(campaignSessionsPath(campaign.id, active.id, search))}
          />
        ) : sessionId ? (
          <EmptyState
            icon={<CalendarDays />}
            title={t`This session no longer exists`}
            action={<Link to={campaignSessionsPath(campaign.id, undefined, search)}>{t`All sessions`}</Link>}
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
    </WorkspaceLayout>
  );
}

type CampaignSessionsPageProps = { isCreating?: boolean; isWritingLog?: boolean };

export function CampaignSessionsPage({ isCreating = false, isWritingLog = false }: CampaignSessionsPageProps) {
  const { campaignId = '', sessionId = null } = useParams();
  const [now, setNow] = useState(currentMinute);

  return (
    <PageQueryBoundary>
      <CampaignSessions
        campaignId={campaignId}
        sessionId={sessionId}
        isCreating={isCreating}
        isWritingLog={isWritingLog}
        now={now}
        onNowChanged={setNow}
      />
    </PageQueryBoundary>
  );
}
