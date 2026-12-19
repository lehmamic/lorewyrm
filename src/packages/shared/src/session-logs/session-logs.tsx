import { useLingui } from '@lingui/react/macro';
import { NotebookPen } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useSearchParams } from 'react-router';

import { Button, ControlSize, Heading, HeadingSize, Spinner, Text, TextColor } from '@dm-tool/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { parseInstant } from '../relay/scalars';
import { newLogParameter } from '../routing/app-path';
import type { sessionLogsQuery } from './__generated__/sessionLogsQuery.graphql';
import { NewSessionLog } from './new-session-log';
import { SessionLogEntry } from './session-log-entry';
import { LogList, LogsHeader, LogsRoot } from './session-logs.styled';

type SessionLogsProps = {
  campaignId: string;
  sessionId: string;
  sessionStatus: string;
  isGameMaster: boolean;
};

function LoadedLogs({ campaignId, sessionId, sessionStatus, isWriting }: SessionLogsProps & { isWriting: boolean }) {
  const { t } = useLingui();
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
          <SessionLogEntry log={log} campaignId={campaignId} sessionId={sessionId} sessionStatus={sessionStatus} />
        </li>
      ))}
    </LogList>
  );
}

export function SessionLogs(props: SessionLogsProps) {
  const { t } = useLingui();
  const [parameters, setParameters] = useSearchParams();
  const isWriting = parameters.has(newLogParameter);

  const setIsWriting = (isOpen: boolean) =>
    setParameters(
      (current) => {
        const next = new URLSearchParams(current);
        if (isOpen) {
          next.set(newLogParameter, '1');
        } else {
          next.delete(newLogParameter);
        }
        return next;
      },
      { replace: true },
    );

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
