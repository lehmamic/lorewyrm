import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useWithdrawWorldInvitationMutation as Mutation } from './__generated__/useWithdrawWorldInvitationMutation.graphql';

const mutation = graphql`
  mutation useWithdrawWorldInvitationMutation($id: ID!, $invitationId: ID!) {
    withdrawWorldInvitation(input: { id: $id, invitationId: $invitationId }) {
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

const errorsOf = (response: Mutation['response']) => response.withdrawWorldInvitation.errors;

export function useWithdrawWorldInvitationMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
