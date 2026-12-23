import { graphql, useFragment } from 'react-relay';

import type { PluginPack } from '@lorewyrm/plugin-api';

import type { useRules_plugin$key } from './__generated__/useRules_plugin.graphql';
import { packOf } from './parse-pack';
import { usePluginSource } from './use-plugin-source';
import { type RulePluginStatus, useRulePluginBundle } from './use-rule-plugin-bundle';

export type Rules = {
  status: RulePluginStatus;
  pluginId: string | null;
  pack: PluginPack | null;
  error: Error | null;
};

export function useRules(plugin: useRules_plugin$key | null | undefined): Rules {
  const data = useFragment(
    graphql`
      fragment useRules_plugin on RulePlugin {
        systemId
        version
      }
    `,
    plugin,
  );
  const source = usePluginSource(data);
  const { status, pluginId, error } = useRulePluginBundle(source);

  return { status, pluginId, pack: packOf(source), error };
}
