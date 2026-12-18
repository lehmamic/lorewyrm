import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteCharacterMutation as Mutation } from './__generated__/useDeleteCharacterMutation.graphql';

const mutation = graphql`
  mutation useDeleteCharacterMutation($id: ID!) {
    deleteCharacter(input: { id: $id }) {
      id
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteCharacter.errors;

export function useDeleteCharacterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
