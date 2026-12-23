import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRevertMigrationRunMutation as Mutation } from './__generated__/useRevertMigrationRunMutation.graphql';

const mutation = graphql`
  mutation useRevertMigrationRunMutation($id: ID!) {
    revertMigrationRun(input: { id: $id }) {
      migrationRun {
        id
        status
        canBeTakenBack
        revertedAt
        counts {
          migrated
          failed
          waiting
          reverted
          changedSince
        }
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.revertMigrationRun.errors;

export function useRevertMigrationRunMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
