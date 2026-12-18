import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCreateStatblockMutation as Mutation } from './__generated__/useCreateStatblockMutation.graphql';

const mutation = graphql`
  mutation useCreateStatblockMutation($campaignId: ID!, $name: String!, $baseEntryId: String, $baseStatblockId: ID) {
    createStatblock(
      input: { campaignId: $campaignId, name: $name, baseEntryId: $baseEntryId, baseStatblockId: $baseStatblockId }
    ) {
      statblock {
        id
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.createStatblock.errors;

export function useCreateStatblockMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
