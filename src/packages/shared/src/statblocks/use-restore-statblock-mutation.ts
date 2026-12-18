import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreStatblockMutation as Mutation } from './__generated__/useRestoreStatblockMutation.graphql';

const mutation = graphql`
  mutation useRestoreStatblockMutation($id: ID!, $locale: String!) {
    restoreStatblock(input: { id: $id }) {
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

const errorsOf = (response: Mutation['response']) => response.restoreStatblock.errors;

export function useRestoreStatblockMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
