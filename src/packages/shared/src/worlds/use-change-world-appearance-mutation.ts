import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeWorldAppearanceMutation as Mutation } from './__generated__/useChangeWorldAppearanceMutation.graphql';

const mutation = graphql`
  mutation useChangeWorldAppearanceMutation($id: ID!, $appearance: AppearanceInput!) {
    changeWorldAppearance(input: { id: $id, appearance: $appearance }) {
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

const errorsOf = (response: Mutation['response']) => response.changeWorldAppearance.errors;

export function useChangeWorldAppearanceMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
