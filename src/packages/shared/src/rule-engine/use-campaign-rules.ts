import { graphql, useFragment } from 'react-relay';

import type { PluginPack } from '@dm-tool/system-api';

import type { useCampaignRules_campaign$key } from './__generated__/useCampaignRules_campaign.graphql';
import { useCampaignRulePlugin } from './use-campaign-rule-plugin';
import { useRulePack } from './use-rule-pack';
import type { RulePluginStatus } from './use-rule-plugin-bundle';

export type CampaignRules = {
  status: RulePluginStatus;
  pluginId: string | null;
  pack: PluginPack | null;
};

export function useCampaignRules(campaign: useCampaignRules_campaign$key): CampaignRules {
  const data = useFragment(
    graphql`
      fragment useCampaignRules_campaign on Campaign {
        ...useRulePack_campaign
        ...useCampaignRulePlugin_campaign
      }
    `,
    campaign,
  );
  const { status, pluginId } = useCampaignRulePlugin(data);
  const pack = useRulePack(data);

  return { status, pluginId, pack };
}
