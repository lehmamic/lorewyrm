import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreCampaignInvitationMutation as Mutation } from './__generated__/useRestoreCampaignInvitationMutation.graphql';

const mutation = graphql`
  mutation useRestoreCampaignInvitationMutation($id: ID!, $invitationId: ID!) {
    restoreCampaignInvitation(input: { id: $id, invitationId: $invitationId }) {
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

const errorsOf = (response: Mutation['response']) => response.restoreCampaignInvitation.errors;

export function useRestoreCampaignInvitationMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
