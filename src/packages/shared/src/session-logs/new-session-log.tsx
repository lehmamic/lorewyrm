import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { graphql } from 'react-relay';

import { Alert, Button, Card, Spinner, Tone } from '@lorewyrm/design-system';

import { useOpenCreatedEntry } from '../new-entry/new-entry-form';
import { QueryBoundary } from '../relay/query-boundary';
import { useFreshQuery } from '../relay/use-fresh-query';
import { sessionLogPath } from '../routing/app-path';
import { useSessionsSearch } from '../sessions/use-sessions-view';
import type { newSessionLogQuery } from './__generated__/newSessionLogQuery.graphql';
import { createSessionLogDraft } from './session-log-draft';
import { SessionLogEditor } from './session-log-editor';
import { SessionLogKind } from './session-log-kind';
import { LogEditorActions } from './session-logs.styled';
import { useAddSessionLogMutation } from './use-add-session-log-mutation';

type NewSessionLogProps = {
  campaignId: string;
  sessionId: string;
  sessionStatus: string;
  isGameMaster: boolean;
  onCancel: () => void;
};

function DraftedSessionLog({
  campaignId,
  sessionId,
  sessionStatus,
  isGameMaster,
  request,
  onCancel,
}: NewSessionLogProps & { request: string }) {
  const { t } = useLingui();
  const openCreated = useOpenCreatedEntry();
  const search = useSessionsSearch();
  const { execute, isProcessing } = useAddSessionLogMutation(sessionId);
  const { node } = useFreshQuery<newSessionLogQuery>(
    graphql`
      query newSessionLogQuery($id: ID!) {
        node(id: $id) {
          ... on Session {
            run {
              path {
                sceneName
                note
              }
              notes
            }
          }
        }
      }
    `,
    { id: sessionId },
    { fetchKey: request },
  );
  const { text, secret } = createSessionLogDraft(node?.run ?? { path: [], notes: '' }, {
    scenes: t`Scenes`,
    pathNotes: t`Notes on the way`,
    liveNotes: t`Live notes`,
  });

  return (
    <SessionLogEditor
      label={isGameMaster ? t`New game master log` : t`New entry`}
      campaignId={campaignId}
      sessionStatus={sessionStatus}
      initialDraft={{
        kind: isGameMaster ? SessionLogKind.GameMaster : SessionLogKind.Diary,
        character: null,
        text,
        secret,
      }}
      isReleased={false}
      isSecretReleased={false}
      isProcessing={isProcessing}
      submitLabel={t`Create`}
      onSave={async (draft) => {
        const response = await execute({
          input: {
            sessionId,
            kind: draft.kind,
            text: draft.text,
            secret: isGameMaster ? draft.secret : null,
            characterId: draft.character?.id ?? null,
          },
        });
        return response.addSessionLog.sessionLog!.id;
      }}
      onSaved={(id) => openCreated(sessionLogPath(campaignId, sessionId, id, search))}
      onCancel={onCancel}
    />
  );
}

export function NewSessionLog(props: NewSessionLogProps) {
  const { t } = useLingui();
  const [request, setRequest] = useState(() => crypto.randomUUID());

  const retry = (reset: () => void) => {
    setRequest(crypto.randomUUID());
    reset();
  };

  return (
    <Card>
      <QueryBoundary
        fallback={<Spinner label={t`Loading`} />}
        errorFallback={(reset) => (
          <Alert
            tone={Tone.Danger}
            title={t`The draft could not be loaded`}
            description={t`Check your connection and try again.`}
          >
            <LogEditorActions>
              <Button onClick={() => retry(reset)}>{t`Try again`}</Button>
              <Button onClick={props.onCancel}>{t`Cancel`}</Button>
            </LogEditorActions>
          </Alert>
        )}
      >
        <DraftedSessionLog {...props} request={request} />
      </QueryBoundary>
    </Card>
  );
}
