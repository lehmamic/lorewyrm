import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useStartCampaignCharacterMutation as Mutation } from './__generated__/useStartCampaignCharacterMutation.graphql';

const mutation = graphql`
  mutation useStartCampaignCharacterMutation($input: StartCampaignCharacterInput!) {
    startCampaignCharacter(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.startCampaignCharacter.errors;

export function useStartCampaignCharacterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
