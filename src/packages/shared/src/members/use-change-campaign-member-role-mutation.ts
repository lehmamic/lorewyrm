import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCampaignMemberRoleMutation as Mutation } from './__generated__/useChangeCampaignMemberRoleMutation.graphql';

const mutation = graphql`
  mutation useChangeCampaignMemberRoleMutation($id: ID!, $userId: ID!, $role: CampaignRole!) {
    changeCampaignMemberRole(input: { id: $id, userId: $userId, role: $role }) {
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

const errorsOf = (response: Mutation['response']) => response.changeCampaignMemberRole.errors;

export function useChangeCampaignMemberRoleMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
