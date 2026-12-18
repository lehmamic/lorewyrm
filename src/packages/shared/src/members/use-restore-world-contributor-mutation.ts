import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreWorldContributorMutation as Mutation } from './__generated__/useRestoreWorldContributorMutation.graphql';

const mutation = graphql`
  mutation useRestoreWorldContributorMutation($id: ID!, $userId: ID!) {
    restoreWorldContributor(input: { id: $id, userId: $userId }) {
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

const errorsOf = (response: Mutation['response']) => response.restoreWorldContributor.errors;

export function useRestoreWorldContributorMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
