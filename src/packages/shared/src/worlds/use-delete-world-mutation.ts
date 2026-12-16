import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteWorldMutation as Mutation } from './__generated__/useDeleteWorldMutation.graphql';

const mutation = graphql`
  mutation useDeleteWorldMutation($id: ID!) {
    deleteWorld(input: { id: $id }) {
      id
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteWorld.errors;

export function useDeleteWorldMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
