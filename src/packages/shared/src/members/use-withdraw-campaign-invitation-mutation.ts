import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useWithdrawCampaignInvitationMutation as Mutation } from './__generated__/useWithdrawCampaignInvitationMutation.graphql';

const mutation = graphql`
  mutation useWithdrawCampaignInvitationMutation($id: ID!, $invitationId: ID!) {
    withdrawCampaignInvitation(input: { id: $id, invitationId: $invitationId }) {
      campaign {
        id
        ...campaignMembers_campaign
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.withdrawCampaignInvitation.errors;

export function useWithdrawCampaignInvitationMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
