import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCampaignPartyMutation as Mutation } from './__generated__/useChangeCampaignPartyMutation.graphql';

const mutation = graphql`
  mutation useChangeCampaignPartyMutation($id: ID!, $party: PartyInput!) {
    changeCampaignParty(input: { id: $id, party: $party }) {
      campaign {
        id
        ...campaignFields_campaign
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.changeCampaignParty.errors;

export function useChangeCampaignPartyMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
