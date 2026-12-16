import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreWorldMutation as Mutation } from './__generated__/useRestoreWorldMutation.graphql';

const mutation = graphql`
  mutation useRestoreWorldMutation($id: ID!) {
    restoreWorld(input: { id: $id }) {
      world {
        id
        ...worldFields_world
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.restoreWorld.errors;

export function useRestoreWorldMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
