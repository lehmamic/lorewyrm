import { useLingui } from '@lingui/react/macro';
import { NotebookPen } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { Button, ControlSize, Heading, HeadingSize, Spinner, Text, TextColor } from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { parseInstant } from '../relay/scalars';
import { logParameter, newLogParameter } from '../routing/app-path';
import { optionalParameter, useUrlAction, useUrlState } from '../routing/url-state';
import type { sessionLogsQuery } from './__generated__/sessionLogsQuery.graphql';
import { NewSessionLog } from './new-session-log';
import { SessionLogEntry } from './session-log-entry';
import { LogList, LogsHeader, LogsRoot } from './session-logs.styled';

const linkedLogSchema = { logId: optionalParameter(logParameter) };

type SessionLogsProps = {
  campaignId: string;
  sessionId: string;
  sessionStatus: string;
  isGameMaster: boolean;
};

function LoadedLogs({ campaignId, sessionId, sessionStatus, isWriting }: SessionLogsProps & { isWriting: boolean }) {
  const { t } = useLingui();
  const [{ logId }] = useUrlState(linkedLogSchema);
  const { node } = useLazyLoadQuery<sessionLogsQuery>(
    graphql`
      query sessionLogsQuery($id: ID!) {
        node(id: $id) {
          ... on Session {
            logs {
              id
              createdAt
              ...sessionLogEntry_log
            }
          }
        }
      }
    `,
    { id: sessionId },
    { fetchPolicy: 'store-and-network' },
  );
  const logs = useMemo(
    () =>
      [...(node?.logs ?? [])].sort((left, right) =>
        parseInstant(left.createdAt).compareTo(parseInstant(right.createdAt)),
      ),
    [node],
  );

  if (logs.length === 0) {
    return isWriting ? null : <Text color={TextColor.Muted}>{t`No log entry here yet.`}</Text>;
  }

  return (
    <LogList aria-label={t`Log entries`}>
      {logs.map((log) => (
        <li key={log.id}>
          <SessionLogEntry
            log={log}
            campaignId={campaignId}
            sessionId={sessionId}
            sessionStatus={sessionStatus}
            isSelected={log.id === logId}
          />
        </li>
      ))}
    </LogList>
  );
}

export function SessionLogs(props: SessionLogsProps) {
  const { t } = useLingui();
  const [isWriting, setIsWriting] = useUrlAction(newLogParameter);

  return (
    <LogsRoot aria-labelledby="session-logs-heading">
      <LogsHeader>
        <Heading level={3} size={HeadingSize.Small} id="session-logs-heading">
          {t`Session log`}
        </Heading>
        {!isWriting && (
          <Button size={ControlSize.Small} iconStart={<NotebookPen aria-hidden />} onClick={() => setIsWriting(true)}>
            {t`Write log`}
          </Button>
        )}
      </LogsHeader>
      <QueryBoundary
        fallback={<Spinner label={t`Loading`} />}
        errorFallback={<Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
      >
        <LoadedLogs {...props} isWriting={isWriting} />
      </QueryBoundary>
      {isWriting && <NewSessionLog {...props} onClose={() => setIsWriting(false)} />}
    </LogsRoot>
  );
}
