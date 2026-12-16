import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useUpdateCampaignBasicsMutation as Mutation } from './__generated__/useUpdateCampaignBasicsMutation.graphql';

const mutation = graphql`
  mutation useUpdateCampaignBasicsMutation($input: UpdateCampaignBasicsInput!) {
    updateCampaignBasics(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.updateCampaignBasics.errors;

export function useUpdateCampaignBasicsMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
