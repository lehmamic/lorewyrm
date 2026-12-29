import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useReplaceRemovedEntryMutation as Mutation } from './__generated__/useReplaceRemovedEntryMutation.graphql';

const mutation = graphql`
  mutation useReplaceRemovedEntryMutation($entryId: String!, $replacementId: String!, $locale: String!) {
    replaceRemovedEntry(input: { entryId: $entryId, replacementId: $replacementId, locale: $locale }) {
      migrationRun {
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

const errorsOf = (response: Mutation['response']) => response.replaceRemovedEntry.errors;

export function useReplaceRemovedEntryMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
