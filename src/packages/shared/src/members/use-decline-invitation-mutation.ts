import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeclineInvitationMutation as Mutation } from './__generated__/useDeclineInvitationMutation.graphql';
import { removeMyInvitation } from './remove-my-invitation';

const mutation = graphql`
  mutation useDeclineInvitationMutation($token: String!) {
    declineInvitation(input: { token: $token }) {
      token
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.declineInvitation.errors;

const updater = (store: RecordSourceSelectorProxy<Mutation['response']>) =>
  removeMyInvitation(store, store.getRootField('declineInvitation')?.getValue('token'));

export function useDeclineInvitationMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater });
}
