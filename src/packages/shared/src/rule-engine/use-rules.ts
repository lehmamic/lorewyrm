import { graphql, useFragment } from 'react-relay';

import type { PluginPack } from '@dm-tool/system-api';

import type { useRules_plugin$key } from './__generated__/useRules_plugin.graphql';
import { useRulePack } from './use-rule-pack';
import { type RulePluginStatus, useRulePluginBundle } from './use-rule-plugin-bundle';

export type Rules = {
  status: RulePluginStatus;
  pluginId: string | null;
  pack: PluginPack | null;
};

export function useRules(plugin: useRules_plugin$key | null | undefined): Rules {
  const data = useFragment(
    graphql`
      fragment useRules_plugin on RulePlugin {
        id
        systemId
        version
        manifest
        script
        pack
        ...useRulePack_plugin
      }
    `,
    plugin,
  );
  const { status, pluginId } = useRulePluginBundle(data);
  const pack = useRulePack(data);

  return { status, pluginId, pack };
}
