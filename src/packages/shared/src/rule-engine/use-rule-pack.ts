import { graphql, useFragment } from 'react-relay';

import type { PluginPack } from '@dm-tool/system-api';

import type { useRulePack_plugin$key } from './__generated__/useRulePack_plugin.graphql';
import { packOf } from './parse-pack';
import { useQuietPluginSource } from './use-plugin-source';

export function useRulePack(plugin: useRulePack_plugin$key | null | undefined): PluginPack | null | undefined {
  const data = useFragment(
    graphql`
      fragment useRulePack_plugin on RulePlugin {
        systemId
        version
      }
    `,
    plugin,
  );
  const source = useQuietPluginSource(data);

  return source === undefined ? undefined : packOf(source);
}
