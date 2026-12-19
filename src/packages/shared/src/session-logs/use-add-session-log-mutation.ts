import { useMemo } from 'react';
import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useAddSessionLogMutation as Mutation } from './__generated__/useAddSessionLogMutation.graphql';
import { addLogToSession } from './session-log-store';

const mutation = graphql`
  mutation useAddSessionLogMutation($input: AddSessionLogInput!) {
    addSessionLog(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.addSessionLog.errors;

export function useAddSessionLogMutation(sessionId: string) {
  const config = useMemo(
    () => ({
      updater: (store: RecordSourceSelectorProxy<Mutation['response']>) =>
        addLogToSession(store, sessionId, store.getRootField('addSessionLog')?.getLinkedRecord('sessionLog')),
    }),
    [sessionId],
  );

  return usePromiseMutation<Mutation>(mutation, errorsOf, config);
}
