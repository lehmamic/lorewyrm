import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCreateCampaignMutation as Mutation } from './__generated__/useCreateCampaignMutation.graphql';

const mutation = graphql`
  mutation useCreateCampaignMutation($input: CreateCampaignInput!) {
    createCampaign(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.createCampaign.errors;

export function useCreateCampaignMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
