import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCancelDatePollMutation as Mutation } from './__generated__/useCancelDatePollMutation.graphql';

const mutation = graphql`
  mutation useCancelDatePollMutation($input: CancelDatePollInput!) {
    cancelDatePoll(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.cancelDatePoll.errors;

export function useCancelDatePollMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
