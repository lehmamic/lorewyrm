import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreCampaignMemberMutation as Mutation } from './__generated__/useRestoreCampaignMemberMutation.graphql';

const mutation = graphql`
  mutation useRestoreCampaignMemberMutation($id: ID!, $userId: ID!) {
    restoreCampaignMember(input: { id: $id, userId: $userId }) {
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

const errorsOf = (response: Mutation['response']) => response.restoreCampaignMember.errors;

export function useRestoreCampaignMemberMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
