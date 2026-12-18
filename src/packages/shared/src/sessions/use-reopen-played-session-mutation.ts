import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useReopenPlayedSessionMutation as Mutation } from './__generated__/useReopenPlayedSessionMutation.graphql';

const mutation = graphql`
  mutation useReopenPlayedSessionMutation($input: ReopenPlayedSessionInput!) {
    reopenPlayedSession(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.reopenPlayedSession.errors;

export function useReopenPlayedSessionMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
