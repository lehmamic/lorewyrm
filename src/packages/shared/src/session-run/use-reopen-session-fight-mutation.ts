import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useReopenSessionFightMutation as Mutation } from './__generated__/useReopenSessionFightMutation.graphql';

const mutation = graphql`
  mutation useReopenSessionFightMutation($input: ReopenSessionFightInput!) {
    reopenSessionFight(input: $input) {
      session {
        id
        ...sessionRunFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.reopenSessionFight.errors;

export function useReopenSessionFightMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
