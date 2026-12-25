import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCampaignRuleOptionsMutation as Mutation } from './__generated__/useChangeCampaignRuleOptionsMutation.graphql';

const mutation = graphql`
  mutation useChangeCampaignRuleOptionsMutation($input: ChangeCampaignRuleOptionsInput!) {
    changeCampaignRuleOptions(input: $input) {
      campaign {
        id
        ruleOptions {
          optionId
          isEnabled
        }
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.changeCampaignRuleOptions.errors;

export function useChangeCampaignRuleOptionsMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
