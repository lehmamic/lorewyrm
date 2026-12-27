import { BookOpen, Crown, FileText, StickyNote } from 'lucide-react';
import { useId } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { useDateFormat } from '../i18n/format-date';
import { excerptOf } from '../links/plain-text';
import { parseInstant } from '../relay/scalars';
import { sessionLogPath } from '../routing/app-path';
import { SessionItems, SessionLinkMeta, SessionLinkTitle } from '../sessions/session-list.styled';
import { useSessionLabels } from '../sessions/use-session-labels';
import type { newSessionLogs_log$data, newSessionLogs_log$key } from './__generated__/newSessionLogs_log.graphql';
import { NewLogIcon, NewLogLink, NewLogRow, NewLogText } from './new-session-logs.styled';
import { SessionLogKind } from './session-log-kind';
import { useSessionLogLabels } from './use-session-log-labels';

const kindIcons = {
  [SessionLogKind.GameMaster]: Crown,
  [SessionLogKind.Diary]: BookOpen,
  [SessionLogKind.Summary]: FileText,
  [SessionLogKind.Notes]: StickyNote,
};

function NewSessionLogRow({ log }: { log: newSessionLogs_log$data[number] }) {
  const { formatInstant } = useDateFormat();
  const { personName } = useSessionLabels();
  const { logTitle } = useSessionLogLabels();
  const titleId = useId();
  const authorId = useId();
  const placeId = useId();
  const previewId = useId();
  const { logId, kind, author, character, sharedSince, sessionId, sessionTitle, campaign } = log;
  const Icon = kindIcons[kind as SessionLogKind] ?? StickyNote;
  const preview = excerptOf(log.text);

  return (
    <NewLogRow>
      <NewLogIcon>
        <Icon aria-hidden />
      </NewLogIcon>
      <NewLogText>
        <NewLogLink
          to={sessionLogPath(campaign.campaignId, sessionId, logId)}
          aria-labelledby={`${titleId} ${authorId} ${placeId}`}
          aria-describedby={preview ? previewId : undefined}
        >
          <SessionLinkTitle id={titleId}>{logTitle(kind, character?.name)}</SessionLinkTitle>{' '}
          <SessionLinkMeta id={authorId}>
            {personName(author.displayName)} · {formatInstant(parseInstant(sharedSince))}
          </SessionLinkMeta>{' '}
          <SessionLinkMeta id={placeId}>
            {sessionTitle} · {campaign.name}
          </SessionLinkMeta>
        </NewLogLink>
        {preview && (
          <Text size={TextSize.Small} color={TextColor.Secondary} clamp={2} id={previewId}>
            {preview}
          </Text>
        )}
      </NewLogText>
    </NewLogRow>
  );
}

export function NewSessionLogs({ label, logs: logsRef }: { label: string; logs: newSessionLogs_log$key }) {
  const logs = useFragment(
    graphql`
      fragment newSessionLogs_log on NewSessionLog @relay(plural: true) {
        logId
        kind
        author {
          displayName
        }
        character {
          name
        }
        text
        sharedSince
        sessionId
        sessionTitle
        campaign {
          campaignId
          name
        }
      }
    `,
    logsRef,
  );

  return (
    <SessionItems aria-label={label}>
      {logs.map((log) => (
        <NewSessionLogRow key={log.logId} log={log} />
      ))}
    </SessionItems>
  );
}
