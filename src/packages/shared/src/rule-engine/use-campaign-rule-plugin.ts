import { graphql, useFragment } from 'react-relay';

import type { useCampaignRulePlugin_campaign$key } from './__generated__/useCampaignRulePlugin_campaign.graphql';
import { type RulePluginState, useRulePluginBundle } from './use-rule-plugin-bundle';

export function useCampaignRulePlugin(campaign: useCampaignRulePlugin_campaign$key): RulePluginState {
  const data = useFragment(
    graphql`
      fragment useCampaignRulePlugin_campaign on Campaign {
        rulePlugin {
          id
          systemId
          version
          manifest
          script
          pack
        }
      }
    `,
    campaign,
  );
  return useRulePluginBundle(data.rulePlugin);
}
