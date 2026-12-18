import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRemoveCharacterFromCampaignMutation as Mutation } from './__generated__/useRemoveCharacterFromCampaignMutation.graphql';

const mutation = graphql`
  mutation useRemoveCharacterFromCampaignMutation($input: RemoveCharacterFromCampaignInput!) {
    removeCharacterFromCampaign(input: $input) {
      character {
        id
        ...characterFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.removeCharacterFromCampaign.errors;

export function useRemoveCharacterFromCampaignMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
