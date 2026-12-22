import { graphql, useFragment } from 'react-relay';

import type { PluginPack } from '@lorewyrm/plugin-api';

import type { useRulePack_plugin$key } from './__generated__/useRulePack_plugin.graphql';
import { packOf } from './parse-pack';
import { type PluginSourceFailure, usePluginSourceFailure, useQuietPluginSource } from './use-plugin-source';

type RulePackPlugin = useRulePack_plugin$key | null | undefined;

const rulePackFragment = graphql`
  fragment useRulePack_plugin on RulePlugin {
    systemId
    version
  }
`;

export function useRulePack(plugin: RulePackPlugin): PluginPack | null | undefined {
  const source = useQuietPluginSource(useFragment(rulePackFragment, plugin));

  return source === undefined ? undefined : packOf(source);
}

export function useRulePackFailure(plugin: RulePackPlugin): PluginSourceFailure {
  return usePluginSourceFailure(useFragment(rulePackFragment, plugin));
}
