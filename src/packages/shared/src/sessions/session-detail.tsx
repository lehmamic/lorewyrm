import type { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { Play, Trash2, Vote } from 'lucide-react';
import { useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import {
  Button,
  ButtonVariant,
  DocumentAside,
  DocumentLayout,
  DocumentMain,
  IconButton,
} from '@lorewyrm/design-system';

import { EncounterLinkKind } from '../encounters/encounter-link';
import { LinkedEncounters } from '../encounters/linked-encounters';
import { useDateFormat } from '../i18n/format-date';
import { parseLocalDateTime } from '../relay/scalars';
import { sessionRunPath } from '../routing/app-path';
import { SessionLogs } from '../session-logs/session-logs';
import type { sessionDetail_session$key } from './__generated__/sessionDetail_session.graphql';
import { CalendarDownload } from './calendar-download';
import { DatePoll } from './date-poll';
import { GuestWorldField, type WorldOption } from './guest-world-field';
import { PollSetup } from './poll-setup';
import { SessionDateForm } from './session-date-form';
import { DetailActions, DetailFacts, DetailHeader, DetailPlan, DetailRoot } from './session-detail.styled';
import { SessionPrepTasks } from './session-prep-tasks';
import { type SceneOption, SessionScenes } from './session-scenes';
import { SessionStatus } from './session-status';
import { SessionStatusBadge } from './session-status-badge';
import { SessionTitle } from './session-title';
import { useSessionActions } from './use-session-actions';

type SessionDetailProps = {
  session: sessionDetail_session$key;
  freeDates: readonly LocalDateTime[];
  scenes: readonly SceneOption[];
  worlds: readonly WorldOption[];
  homeWorldName: string;
  isWritingLog: boolean;
  onChanged: () => void;
  onGone: () => void;
  onRestored: () => void;
};

export function SessionDetail({
  session: sessionRef,
  freeDates,
  scenes,
  worlds,
  homeWorldName,
  isWritingLog,
  onChanged,
  onGone,
  onRestored,
}: SessionDetailProps) {
  const { t } = useLingui();
  const { formatDateTime } = useDateFormat();
  const [isSettingUpPoll, setIsSettingUpPoll] = useState(false);
  const session = useFragment(
    graphql`
      fragment sessionDetail_session on Session {
        id
        title
        status
        date
        canReopenPoll
        viewerCanEdit
        campaign {
          campaignId
        }
        ...datePoll_session
        ...sessionScenes_session
        ...sessionPrepTasks_session
        ...guestWorldField_session
      }
    `,
    sessionRef,
  );
  const { id, title, status, viewerCanEdit } = session;
  const date = session.date ? parseLocalDateTime(session.date) : null;
  const isPlayed = status === SessionStatus.Played;
  const isPoll = status === SessionStatus.DatePoll;
  const canSchedule = status === SessionStatus.Draft || status === SessionStatus.Scheduled;
  const actions = useSessionActions({ id, title, onChanged, onGone, onRestored });

  // With keys, so that a log in progress survives the change of the order.
  const logs = (
    <DocumentMain key="logs">
      <SessionLogs
        campaignId={session.campaign.campaignId}
        sessionId={id}
        sessionStatus={status}
        isGameMaster={viewerCanEdit}
        isWriting={isWritingLog}
      />
    </DocumentMain>
  );
  const preparation = viewerCanEdit && (
    <DocumentAside key="preparation" label={t`Preparation`} isSticky={false}>
      <DetailPlan>
        {/* The start scene of a played session can carry its mark. */}
        <SessionScenes session={session} scenes={scenes} onSaved={isPlayed ? onChanged : undefined} />
        <LinkedEncounters campaignId={session.campaign.campaignId} target={{ kind: EncounterLinkKind.Session, id }} />
        <SessionPrepTasks session={session} />
        <GuestWorldField session={session} homeWorldName={homeWorldName} worlds={worlds} />
      </DetailPlan>
    </DocumentAside>
  );

  return (
    <DetailRoot aria-label={title}>
      <DetailHeader>
        <SessionTitle id={id} title={title} canEdit={viewerCanEdit} />
        <DetailFacts>
          <SessionStatusBadge status={status} />
          {date && (
            <>
              <span>{formatDateTime(date)}</span>
              <CalendarDownload sessionId={id} title={title} onOutdated={onChanged} />
            </>
          )}
        </DetailFacts>
      </DetailHeader>

      {viewerCanEdit && (
        <>
          {canSchedule && (
            <SessionDateForm
              key={session.date ?? 'none'}
              date={date}
              isProcessing={actions.isProcessing}
              onSchedule={(next) => void actions.schedule(next)}
              onClear={() => date && void actions.clearDate(date)}
            />
          )}
          <DetailActions>
            <Button asChild variant={ButtonVariant.Primary} iconStart={<Play aria-hidden />}>
              <Link to={sessionRunPath(session.campaign.campaignId, id)}>{t`Run session`}</Link>
            </Button>
            {status === SessionStatus.Scheduled && (
              <Button disabled={actions.isProcessing} onClick={() => void actions.markPlayed()}>
                {t`Mark as played`}
              </Button>
            )}
            {canSchedule && (
              <Button iconStart={<Vote aria-hidden />} onClick={() => setIsSettingUpPoll(true)}>
                {t`Date poll…`}
              </Button>
            )}
            {canSchedule && session.canReopenPoll && (
              <Button disabled={actions.isProcessing} onClick={() => void actions.reopenPoll()}>
                {t`Reopen the last poll`}
              </Button>
            )}
            {isPoll && (
              <Button disabled={actions.isProcessing} onClick={() => void actions.cancelPoll()}>
                {t`Cancel the poll`}
              </Button>
            )}
            {isPlayed && (
              <Button disabled={actions.isProcessing} onClick={() => void actions.planAgain()}>
                {t`Not played yet`}
              </Button>
            )}
            <IconButton
              label={t`Delete ${title}`}
              icon={<Trash2 aria-hidden />}
              disabled={actions.isProcessing}
              onClick={() => void actions.remove()}
            />
          </DetailActions>
        </>
      )}

      {isPoll && <DatePoll session={session} onChanged={onChanged} />}

      <DocumentLayout isStacked={!viewerCanEdit || !isPlayed}>
        {isPlayed ? [logs, preparation] : [preparation, logs]}
      </DocumentLayout>

      {isSettingUpPoll && (
        <PollSetup
          freeDates={freeDates}
          isProcessing={actions.isOpeningPoll}
          onStart={(dates) => void actions.openPoll(dates).then((isDone) => isDone && setIsSettingUpPoll(false))}
          onClose={() => setIsSettingUpPoll(false)}
        />
      )}
    </DetailRoot>
  );
}
