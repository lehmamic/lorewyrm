import { useMemo } from 'react';
import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteSessionLogMutation as Mutation } from './__generated__/useDeleteSessionLogMutation.graphql';
import { removeLogFromSession } from './session-log-store';

const mutation = graphql`
  mutation useDeleteSessionLogMutation($input: DeleteSessionLogInput!) {
    deleteSessionLog(input: $input) {
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteSessionLog.errors;

export function useDeleteSessionLogMutation(sessionId: string, logId: string) {
  const config = useMemo(
    () => ({
      updater: (
        store: RecordSourceSelectorProxy<Mutation['response']>,
        data: Mutation['response'] | null | undefined,
      ) => {
        if (data && !data.deleteSessionLog.errors?.length) {
          removeLogFromSession(store, sessionId, logId);
        }
      },
    }),
    [logId, sessionId],
  );

  return usePromiseMutation<Mutation>(mutation, errorsOf, config);
}
