import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCreateStatblockMutation as Mutation } from './__generated__/useCreateStatblockMutation.graphql';

const mutation = graphql`
  mutation useCreateStatblockMutation(
    $campaignId: ID!
    $name: String!
    $data: String
    $notes: String
    $baseEntryId: String
    $baseStatblockId: ID
    $copiedFromEntryId: String
  ) {
    createStatblock(
      input: {
        campaignId: $campaignId
        name: $name
        data: $data
        notes: $notes
        baseEntryId: $baseEntryId
        baseStatblockId: $baseStatblockId
        copiedFromEntryId: $copiedFromEntryId
      }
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
