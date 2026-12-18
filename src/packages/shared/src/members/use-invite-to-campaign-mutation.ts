import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useInviteToCampaignMutation as Mutation } from './__generated__/useInviteToCampaignMutation.graphql';

const mutation = graphql`
  mutation useInviteToCampaignMutation($id: ID!, $invitee: InviteeInput!, $role: CampaignRole!, $locale: String!) {
    inviteToCampaign(input: { id: $id, invitee: $invitee, role: $role, locale: $locale }) {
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

const errorsOf = (response: Mutation['response']) => response.inviteToCampaign.errors;

export function useInviteToCampaignMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
