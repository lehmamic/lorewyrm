import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useUpdateStatblockMutation as Mutation } from './__generated__/useUpdateStatblockMutation.graphql';

const mutation = graphql`
  mutation useUpdateStatblockMutation(
    $id: ID!
    $name: String!
    $data: String!
    $notes: String
    $baseEntryId: String
    $baseStatblockId: ID
    $stateVersion: String
    $locale: String!
  ) {
    updateStatblock(
      input: {
        id: $id
        name: $name
        data: $data
        notes: $notes
        baseEntryId: $baseEntryId
        baseStatblockId: $baseStatblockId
        stateVersion: $stateVersion
      }
    ) {
      statblock {
        id
        ...statblockDocument_statblock
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.updateStatblock.errors;

export function useUpdateStatblockMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
