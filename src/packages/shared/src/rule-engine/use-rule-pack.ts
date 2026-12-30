import { graphql, useFragment } from 'react-relay';

import type { PluginPack } from '@lorewyrm/plugin-api';

import type { useRulePack_plugin$key } from './__generated__/useRulePack_plugin.graphql';
import { packWithValuesOf } from './pack-values';
import { packOf } from './parse-pack';
import { type PluginSourceFailure, usePluginSourceFailure, useQuietPluginSource } from './use-plugin-source';

type RulePackPlugin = useRulePack_plugin$key | null | undefined;

const rulePackFragment = graphql`
  fragment useRulePack_plugin on RulePlugin {
    systemId
    version
    packValues
  }
`;

export function useRulePack(plugin: RulePackPlugin): PluginPack | null | undefined {
  const data = useFragment(rulePackFragment, plugin);
  const source = useQuietPluginSource(data);
  if (source === undefined) {
    return undefined;
  }
  const pack = packOf(source);

  return pack && packWithValuesOf(pack, data?.packValues);
}

export function useRulePackFailure(plugin: RulePackPlugin): PluginSourceFailure {
  return usePluginSourceFailure(useFragment(rulePackFragment, plugin));
}
