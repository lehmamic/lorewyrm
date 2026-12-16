import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreCampaignMutation as Mutation } from './__generated__/useRestoreCampaignMutation.graphql';

const mutation = graphql`
  mutation useRestoreCampaignMutation($id: ID!) {
    restoreCampaign(input: { id: $id }) {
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

const errorsOf = (response: Mutation['response']) => response.restoreCampaign.errors;

export function useRestoreCampaignMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
