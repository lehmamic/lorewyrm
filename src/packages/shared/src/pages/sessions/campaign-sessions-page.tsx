import { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { ArrowLeft, CalendarDays, Plus } from 'lucide-react';
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { rhythmDraftOf } from '../../campaigns/rhythm-draft';
import { useErrorToast } from '../../feedback/use-error-toast';
import { parseLocalDateTime, serializeLocalDateTime } from '../../relay/scalars';
import { AppPath, campaignPath, campaignSessionsPath } from '../../routing/app-path';
import { calendarEntriesOf } from '../../sessions/calendar-entries';
import { currentMinute } from '../../sessions/current-minute';
import { groupSessions } from '../../sessions/group-sessions';
import { RhythmPanel } from '../../sessions/rhythm-panel';
import { SessionDetail } from '../../sessions/session-detail';
import { SessionList } from '../../sessions/session-list';
import { SessionsCalendar } from '../../sessions/sessions-calendar';
import { SessionsViewSwitch } from '../../sessions/sessions-view-switch';
import { useCreateSession } from '../../sessions/use-create-session';
import { SessionsView, useSessionsView } from '../../sessions/use-sessions-view';
import { useVisitKey } from '../../side-tools/use-visit-key';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignSessionsPageQuery } from './__generated__/campaignSessionsPageQuery.graphql';
import { BackToCalendar, NewSessionActions, SessionGroup } from './campaign-sessions-page.styled';

type CampaignSessionsProps = {
  campaignId: string;
  sessionId: string | null;
  now: LocalDateTime;
  onNowChanged: (now: LocalDateTime) => void;
};

function CampaignSessions({ campaignId, sessionId, now, onNowChanged }: CampaignSessionsProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const visitKey = useVisitKey();
  const showError = useErrorToast();
  const switchWasUsed = useRef(false);
  const { view, month, search, calendarPathOf, chooseView, showMonth } = useSessionsView(campaignId);
  const creation = useCreateSession(campaignId, search);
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
            isPlayed
          }
          rhythm {
            kind
            slots {
              day
              time
              weeks
            }
          }
          sessions {
            id
            title
            status
            date
            proposals {
              date
            }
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

  const createOnFreeDate = (date: LocalDateTime) => {
    if (date.isAfter(currentMinute())) {
      creation.create(date).catch(showError);
    } else {
      renewFreeDates();
    }
  };

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  const { upcoming, past } = groupSessions(campaign.sessions, now);
  const active = campaign.sessions.find((session) => session.id === sessionId);
  const openDays = [...calendarEntriesOf(active ? [active] : []).values()].flat().map(({ date }) => date.toLocalDate());
  const calendarPath = calendarPathOf(openDays);
  const sessionsPath =
    view === SessionsView.Calendar ? calendarPath : campaignSessionsPath(campaign.id, undefined, search);

  const switcher = (
    <SessionsViewSwitch
      view={view}
      wasUsed={switchWasUsed}
      onChange={(next) => chooseView(next, sessionId ? calendarPath : undefined)}
    />
  );
  const actions = canEdit && (
    <NewSessionActions>
      <Button
        variant={ButtonVariant.Primary}
        iconStart={<Plus aria-hidden />}
        disabled={creation.isProcessing}
        onClick={() => void creation.createOnNextFreeDate().catch(showError)}
      >
        {t`New session`}
      </Button>
      {freeDates.length > 0 && (
        <Button disabled={creation.isProcessing} onClick={() => void creation.create(null).catch(showError)}>
          {t`Without a date`}
        </Button>
      )}
    </NewSessionActions>
  );
  const rhythmPanel = (
    <RhythmPanel
      campaign={campaign}
      freeDates={freeDates}
      isCreating={creation.isProcessing}
      onCreate={createOnFreeDate}
      onChanged={refresh}
    />
  );
  const openSession = active ? (
    <SessionDetail
      key={active.id}
      session={active}
      freeDates={freeDates}
      scenes={campaign.articles
        .filter((article) => article.category === ArticleCategory.Scene)
        .map((article) => ({
          id: article.articleId,
          name: article.name,
          isPlayed: article.isPlayed === true,
        }))}
      worlds={data.myWorlds.filter((world) => world.id !== campaign.world.worldId)}
      homeWorldName={campaign.world.name}
      onChanged={refresh}
      onGone={() => void navigate(sessionsPath)}
      onRestored={() => void navigate(campaignSessionsPath(campaign.id, active.id, search))}
    />
  ) : sessionId ? (
    <EmptyState
      icon={<CalendarDays />}
      title={t`This session no longer exists`}
      action={<Link to={sessionsPath}>{t`All sessions`}</Link>}
    />
  ) : null;

  if (view === SessionsView.Calendar) {
    return (
      <Page
        title={t`Sessions`}
        description={<Link to={campaignPath(campaign.id)}>{campaign.name}</Link>}
        status={openSession ? undefined : switcher}
        actions={actions}
      >
        {openSession ? (
          <>
            <BackToCalendar to={sessionsPath}>
              <ArrowLeft aria-hidden />
              {t`Back to the calendar`}
            </BackToCalendar>
            {openSession}
          </>
        ) : (
          <SessionsCalendar
            campaignId={campaign.id}
            sessions={campaign.sessions}
            month={month}
            search={search}
            rhythm={rhythmDraftOf(campaign.rhythm)}
            canEdit={canEdit}
            isCreating={creation.isProcessing}
            onMonthChange={showMonth}
            onCreate={creation.create}
          >
            {rhythmPanel}
          </SessionsCalendar>
        )}
      </Page>
    );
  }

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
          {switcher}
        </WorkspaceHeader>
        {actions}
        {rhythmPanel}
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
        {openSession ?? (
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

export function CampaignSessionsPage() {
  const { campaignId = '', sessionId = null } = useParams();
  const [now, setNow] = useState(currentMinute);

  return (
    <PageQueryBoundary>
      <CampaignSessions campaignId={campaignId} sessionId={sessionId} now={now} onNowChanged={setNow} />
    </PageQueryBoundary>
  );
}
