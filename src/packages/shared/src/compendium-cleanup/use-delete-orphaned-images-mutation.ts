import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteOrphanedImagesMutation as Mutation } from './__generated__/useDeleteOrphanedImagesMutation.graphql';

const mutation = graphql`
  mutation useDeleteOrphanedImagesMutation {
    deleteOrphanedImages {
      cleanupResult {
        cleanupId
        deleted
        kept
      }
    }
  }
`;

const errorsOf = () => null;

export function useDeleteOrphanedImagesMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
