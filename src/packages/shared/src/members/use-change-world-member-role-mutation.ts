import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeWorldMemberRoleMutation as Mutation } from './__generated__/useChangeWorldMemberRoleMutation.graphql';

const mutation = graphql`
  mutation useChangeWorldMemberRoleMutation($id: ID!, $userId: ID!, $role: WorldRole!) {
    changeWorldMemberRole(input: { id: $id, userId: $userId, role: $role }) {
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

const errorsOf = (response: Mutation['response']) => response.changeWorldMemberRole.errors;

export function useChangeWorldMemberRoleMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
