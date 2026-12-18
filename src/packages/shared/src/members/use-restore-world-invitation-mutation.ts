import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreWorldInvitationMutation as Mutation } from './__generated__/useRestoreWorldInvitationMutation.graphql';

const mutation = graphql`
  mutation useRestoreWorldInvitationMutation($id: ID!, $invitationId: ID!) {
    restoreWorldInvitation(input: { id: $id, invitationId: $invitationId }) {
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

const errorsOf = (response: Mutation['response']) => response.restoreWorldInvitation.errors;

export function useRestoreWorldInvitationMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
