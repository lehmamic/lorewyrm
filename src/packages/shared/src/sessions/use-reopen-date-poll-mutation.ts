import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useReopenDatePollMutation as Mutation } from './__generated__/useReopenDatePollMutation.graphql';

const mutation = graphql`
  mutation useReopenDatePollMutation($input: ReopenDatePollInput!) {
    reopenDatePoll(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.reopenDatePoll.errors;

export function useReopenDatePollMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
