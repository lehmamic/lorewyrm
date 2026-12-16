import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useUpdateWorldMutation as Mutation } from './__generated__/useUpdateWorldMutation.graphql';

const mutation = graphql`
  mutation useUpdateWorldMutation($id: ID!, $name: String!, $description: String, $settingNotes: String) {
    updateWorld(input: { id: $id, name: $name, description: $description, settingNotes: $settingNotes }) {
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

const errorsOf = (response: Mutation['response']) => response.updateWorld.errors;

export function useUpdateWorldMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
