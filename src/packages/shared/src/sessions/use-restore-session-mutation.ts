import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreSessionMutation as Mutation } from './__generated__/useRestoreSessionMutation.graphql';

const mutation = graphql`
  mutation useRestoreSessionMutation($input: RestoreSessionInput!) {
    restoreSession(input: $input) {
      session {
        id
        ...sessionFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.restoreSession.errors;

export function useRestoreSessionMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
