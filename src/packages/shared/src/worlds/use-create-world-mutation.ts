import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCreateWorldMutation as Mutation } from './__generated__/useCreateWorldMutation.graphql';

const mutation = graphql`
  mutation useCreateWorldMutation($world: WorldDraftInput!) {
    createWorld(input: { world: $world }) {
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

const errorsOf = (response: Mutation['response']) => response.createWorld.errors;

export function useCreateWorldMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
