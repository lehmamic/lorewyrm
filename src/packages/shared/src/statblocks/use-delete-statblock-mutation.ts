import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteStatblockMutation as Mutation } from './__generated__/useDeleteStatblockMutation.graphql';

const mutation = graphql`
  mutation useDeleteStatblockMutation($id: ID!) {
    deleteStatblock(input: { id: $id }) {
      id
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteStatblock.errors;

export function useDeleteStatblockMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
