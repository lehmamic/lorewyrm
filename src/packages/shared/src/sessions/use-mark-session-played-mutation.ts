import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useMarkSessionPlayedMutation as Mutation } from './__generated__/useMarkSessionPlayedMutation.graphql';

const mutation = graphql`
  mutation useMarkSessionPlayedMutation($input: MarkSessionPlayedInput!) {
    markSessionPlayed(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.markSessionPlayed.errors;

export function useMarkSessionPlayedMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
