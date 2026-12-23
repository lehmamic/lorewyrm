import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useConfirmCharacterRuleSystemUpgradeMutation as Mutation } from './__generated__/useConfirmCharacterRuleSystemUpgradeMutation.graphql';

const mutation = graphql`
  mutation useConfirmCharacterRuleSystemUpgradeMutation($id: ID!, $locale: String!) {
    confirmCharacterRuleSystemUpgrade(input: { id: $id }) {
      character {
        id
        state
        stateVersion
        play
        draft {
          workflowId
          stepId
          state
        }
        migrationHold {
          ...migrationHoldAlert_hold
        }
        pendingRuleSystemUpgrade {
          toVersion
        }
        rulePlugin {
          ...useRulePack_plugin
          ...rulesBoundary_plugin
        }
        rulePluginNeedsClientUpdate
        isCalculationOutdated
        calculation {
          pluginVersion
          stats
          rolls(locale: $locale)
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

const errorsOf = (response: Mutation['response']) => response.confirmCharacterRuleSystemUpgrade.errors;

export function useConfirmCharacterRuleSystemUpgradeMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
