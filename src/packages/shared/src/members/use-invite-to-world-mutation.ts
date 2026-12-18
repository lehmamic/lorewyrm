import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useInviteToWorldMutation as Mutation } from './__generated__/useInviteToWorldMutation.graphql';

const mutation = graphql`
  mutation useInviteToWorldMutation($id: ID!, $invitee: InviteeInput!, $locale: String!) {
    inviteToWorld(input: { id: $id, invitee: $invitee, locale: $locale }) {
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

const errorsOf = (response: Mutation['response']) => response.inviteToWorld.errors;

export function useInviteToWorldMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
