import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreCharacterMutation as Mutation } from './__generated__/useRestoreCharacterMutation.graphql';

const mutation = graphql`
  mutation useRestoreCharacterMutation($id: ID!) {
    restoreCharacter(input: { id: $id }) {
      character {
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

const errorsOf = (response: Mutation['response']) => response.restoreCharacter.errors;

export function useRestoreCharacterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
