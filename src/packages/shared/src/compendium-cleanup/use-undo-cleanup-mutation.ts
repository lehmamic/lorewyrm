import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useUndoCleanupMutation as Mutation } from './__generated__/useUndoCleanupMutation.graphql';

const mutation = graphql`
  mutation useUndoCleanupMutation($id: UUID!) {
    undoCleanup(input: { id: $id }) {
      cleanupId
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.undoCleanup.errors;

export function useUndoCleanupMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
