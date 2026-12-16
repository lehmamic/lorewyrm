import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCampaignAppearanceMutation as Mutation } from './__generated__/useChangeCampaignAppearanceMutation.graphql';

const mutation = graphql`
  mutation useChangeCampaignAppearanceMutation($id: ID!, $appearance: AppearanceInput!) {
    changeCampaignAppearance(input: { id: $id, appearance: $appearance }) {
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

const errorsOf = (response: Mutation['response']) => response.changeCampaignAppearance.errors;

export function useChangeCampaignAppearanceMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
