import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRemoveCampaignMemberMutation as Mutation } from './__generated__/useRemoveCampaignMemberMutation.graphql';

const mutation = graphql`
  mutation useRemoveCampaignMemberMutation($id: ID!, $userId: ID!) {
    removeCampaignMember(input: { id: $id, userId: $userId }) {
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

const errorsOf = (response: Mutation['response']) => response.removeCampaignMember.errors;

export function useRemoveCampaignMemberMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
