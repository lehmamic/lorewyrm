import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useVoteOnDateMutation as Mutation } from './__generated__/useVoteOnDateMutation.graphql';

const mutation = graphql`
  mutation useVoteOnDateMutation($input: VoteOnDateInput!) {
    voteOnDate(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.voteOnDate.errors;

export function useVoteOnDateMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
