import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Alert, Spinner, Tone } from '@dm-tool/design-system';
import type { PluginPack } from '@dm-tool/system-api';

import type { useCampaignRules_campaign$key } from './__generated__/useCampaignRules_campaign.graphql';
import { useCampaignRules } from './use-campaign-rules';
import { RulePluginStatus } from './use-rule-plugin-bundle';

export type LoadedRules = { pack: PluginPack; pluginId: string };

type CampaignRulesBoundaryProps = {
  campaign: useCampaignRules_campaign$key;
  children: (rules: LoadedRules) => ReactNode;
};

export function CampaignRulesBoundary({ campaign, children }: CampaignRulesBoundaryProps) {
  const { t } = useLingui();
  const { status, pack, pluginId } = useCampaignRules(campaign);

  if (status === RulePluginStatus.None) {
    return (
      <Alert
        tone={Tone.Info}
        title={t`The rule system of this campaign has no plugin`}
        description={t`Characters and stat blocks need a rule system with a plugin.`}
      />
    );
  }
  if (status === RulePluginStatus.Loading) {
    return <Spinner label={t`Loading the rule system`} />;
  }
  if (status === RulePluginStatus.Failed || !pack || !pluginId) {
    return (
      <Alert
        tone={Tone.Danger}
        title={t`The rule system could not be loaded`}
        description={t`Reload the page. Nothing is lost.`}
      />
    );
  }
  return children({ pack, pluginId });
}
