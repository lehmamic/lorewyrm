import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useMarkSessionFightLootMutation as Mutation } from './__generated__/useMarkSessionFightLootMutation.graphql';

const mutation = graphql`
  mutation useMarkSessionFightLootMutation($input: MarkSessionFightLootInput!) {
    markSessionFightLoot(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.markSessionFightLoot.errors;

export function useMarkSessionFightLootMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
