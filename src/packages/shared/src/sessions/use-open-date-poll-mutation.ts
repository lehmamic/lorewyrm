import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useOpenDatePollMutation as Mutation } from './__generated__/useOpenDatePollMutation.graphql';

const mutation = graphql`
  mutation useOpenDatePollMutation($input: OpenDatePollInput!) {
    openDatePoll(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.openDatePoll.errors;

export function useOpenDatePollMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
