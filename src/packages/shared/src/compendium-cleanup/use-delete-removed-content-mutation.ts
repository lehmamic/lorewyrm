import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteRemovedContentMutation as Mutation } from './__generated__/useDeleteRemovedContentMutation.graphql';

const mutation = graphql`
  mutation useDeleteRemovedContentMutation($items: [RemovedContentInput!]!) {
    deleteRemovedContent(input: { items: $items }) {
      cleanupResult {
        cleanupId
        deleted
        kept
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteRemovedContent.errors;

export function useDeleteRemovedContentMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
