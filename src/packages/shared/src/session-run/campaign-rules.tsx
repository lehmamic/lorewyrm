import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Spinner } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import { RulesNeedUpdate } from '../rule-engine/rules-need-update';
import { RulesRequestBoundary } from '../rule-engine/rules-request-boundary';
import { RulePluginStatus } from '../rule-engine/use-rule-plugin-bundle';
import { useRules } from '../rule-engine/use-rules';
import { PublishDetailsScope } from '../side-tools/details/details-scope';
import type {
  campaignRules_campaign$data,
  campaignRules_campaign$key,
} from './__generated__/campaignRules_campaign.graphql';

export type LoadedCampaignRules = { pack: PluginPack; pluginId: string | null };

type CampaignRulesProps = {
  campaign: campaignRules_campaign$key;
  placeholder?: ReactNode;
  children: (rules: LoadedCampaignRules | null) => ReactNode;
};

type WithRulesProps = Omit<CampaignRulesProps, 'campaign'> & { campaign: campaignRules_campaign$data };

function WithRules({ campaign: { id, ruleSystem, rulePlugin }, placeholder, children }: WithRulesProps) {
  const { t } = useLingui();
  const { status, pack, pluginId, replacedEntries } = useRules(rulePlugin);

  if (status === RulePluginStatus.Loading) {
    return (
      <>
        <Spinner label={t`Loading the rule system`} />
        {placeholder}
      </>
    );
  }

  return pack ? (
    <RuleEntriesProvider
      systemId={ruleSystem.id}
      campaignId={id}
      onlyUnlocked
      pack={pack}
      replacedEntries={replacedEntries}
    >
      <PublishDetailsScope campaignId={id}>{children({ pack, pluginId })}</PublishDetailsScope>
    </RuleEntriesProvider>
  ) : (
    children(null)
  );
}

export function CampaignRules({ campaign: campaignRef, placeholder, children }: CampaignRulesProps) {
  const campaign = useFragment(
    graphql`
      fragment campaignRules_campaign on Campaign {
        id
        ruleSystem {
          id
        }
        rulePlugin {
          systemId
          version
          ...useRules_plugin
        }
        rulePluginNeedsClientUpdate
      }
    `,
    campaignRef,
  );

  return (
    <>
      {campaign.rulePluginNeedsClientUpdate && <RulesNeedUpdate />}
      <RulesRequestBoundary plugin={campaign.rulePlugin} placeholder={placeholder}>
        <WithRules campaign={campaign} placeholder={placeholder}>
          {children}
        </WithRules>
      </RulesRequestBoundary>
    </>
  );
}
