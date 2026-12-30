import { graphql, useFragment } from 'react-relay';

import type { PluginManifest, PluginPack } from '@lorewyrm/plugin-api';

import type { useRules_plugin$key } from './__generated__/useRules_plugin.graphql';
import { packWithValuesOf } from './pack-values';
import { packOf } from './parse-pack';
import type { ReplacedEntry } from './rule-entries/rule-entry';
import { usePluginSource } from './use-plugin-source';
import { type RulePluginStatus, useRulePluginBundle } from './use-rule-plugin-bundle';

export type Rules = {
  status: RulePluginStatus;
  pluginId: string | null;
  api: string | null;
  pack: PluginPack | null;
  replacedEntries: readonly ReplacedEntry[];
  error: Error | null;
};

export function useRules(plugin: useRules_plugin$key | null | undefined): Rules {
  const data = useFragment(
    graphql`
      fragment useRules_plugin on RulePlugin {
        systemId
        version
        packValues
        replacedEntries {
          from
          to
        }
      }
    `,
    plugin,
  );
  const source = usePluginSource(data);
  const { status, pluginId, error } = useRulePluginBundle(source);

  const api = source ? (JSON.parse(source.manifest) as PluginManifest).api : null;

  const plain = packOf(source);
  const pack = plain && packWithValuesOf(plain, data?.packValues);

  return { status, pluginId, api, pack, replacedEntries: data?.replacedEntries ?? [], error };
}
