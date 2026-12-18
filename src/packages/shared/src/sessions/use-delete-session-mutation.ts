import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteSessionMutation as Mutation } from './__generated__/useDeleteSessionMutation.graphql';

const mutation = graphql`
  mutation useDeleteSessionMutation($input: DeleteSessionInput!) {
    deleteSession(input: $input) {
      id
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteSession.errors;

export function useDeleteSessionMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
