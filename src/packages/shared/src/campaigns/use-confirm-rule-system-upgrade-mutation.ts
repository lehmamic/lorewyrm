import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useConfirmRuleSystemUpgradeMutation as Mutation } from './__generated__/useConfirmRuleSystemUpgradeMutation.graphql';

const mutation = graphql`
  mutation useConfirmRuleSystemUpgradeMutation($campaignId: ID!) {
    confirmRuleSystemUpgrade(input: { campaignId: $campaignId }) {
      campaign {
        id
        pendingRuleSystemUpgrade {
          toVersion
        }
        rulePlugin {
          ...useRulePack_plugin
          ...rulesBoundary_plugin
        }
        rulePluginNeedsClientUpdate
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.confirmRuleSystemUpgrade.errors;

export function useConfirmRuleSystemUpgradeMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
