import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useAcceptInvitationMutation as Mutation } from './__generated__/useAcceptInvitationMutation.graphql';
import { removeMyInvitation } from './remove-my-invitation';

const mutation = graphql`
  mutation useAcceptInvitationMutation($token: String!) {
    acceptInvitation(input: { token: $token }) {
      invitation {
        token
        campaignId
        worldId
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.acceptInvitation.errors;

const updater = (store: RecordSourceSelectorProxy<Mutation['response']>) =>
  removeMyInvitation(store, store.getRootField('acceptInvitation')?.getLinkedRecord('invitation')?.getValue('token'));

export function useAcceptInvitationMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater });
}
