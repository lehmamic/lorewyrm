import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCopyCompendiumEntryToStatblockMutation as Mutation } from './__generated__/useCopyCompendiumEntryToStatblockMutation.graphql';

const mutation = graphql`
  mutation useCopyCompendiumEntryToStatblockMutation(
    $campaignId: ID!
    $entryId: String!
    $name: String
    $locale: String!
  ) {
    copyCompendiumEntryToStatblock(
      input: { campaignId: $campaignId, entryId: $entryId, name: $name, locale: $locale }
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

const errorsOf = (response: Mutation['response']) => response.copyCompendiumEntryToStatblock.errors;

export function useCopyCompendiumEntryToStatblockMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
