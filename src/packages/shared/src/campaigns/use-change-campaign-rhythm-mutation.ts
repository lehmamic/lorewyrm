import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCampaignRhythmMutation as Mutation } from './__generated__/useChangeCampaignRhythmMutation.graphql';

const mutation = graphql`
  mutation useChangeCampaignRhythmMutation($id: ID!, $rhythm: RhythmInput!) {
    changeCampaignRhythm(input: { id: $id, rhythm: $rhythm }) {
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

const errorsOf = (response: Mutation['response']) => response.changeCampaignRhythm.errors;

export function useChangeCampaignRhythmMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
