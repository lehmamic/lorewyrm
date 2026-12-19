import { useMemo } from 'react';
import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreSessionLogMutation as Mutation } from './__generated__/useRestoreSessionLogMutation.graphql';
import { addLogToSession } from './session-log-store';

const mutation = graphql`
  mutation useRestoreSessionLogMutation($input: RestoreSessionLogInput!) {
    restoreSessionLog(input: $input) {
      sessionLog {
        id
        ...sessionLogEntry_log
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.restoreSessionLog.errors;

export function useRestoreSessionLogMutation(sessionId: string) {
  const config = useMemo(
    () => ({
      updater: (store: RecordSourceSelectorProxy<Mutation['response']>) =>
        addLogToSession(store, sessionId, store.getRootField('restoreSessionLog')?.getLinkedRecord('sessionLog')),
    }),
    [sessionId],
  );

  return usePromiseMutation<Mutation>(mutation, errorsOf, config);
}
