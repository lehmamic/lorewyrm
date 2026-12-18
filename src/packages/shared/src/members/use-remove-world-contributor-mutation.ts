import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRemoveWorldContributorMutation as Mutation } from './__generated__/useRemoveWorldContributorMutation.graphql';

const mutation = graphql`
  mutation useRemoveWorldContributorMutation($id: ID!, $userId: ID!) {
    removeWorldContributor(input: { id: $id, userId: $userId }) {
      world {
        id
        ...worldMembers_world
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.removeWorldContributor.errors;

export function useRemoveWorldContributorMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
