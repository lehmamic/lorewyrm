import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import type { PluginPack } from '@dm-tool/system-api';

import type { useRulePack_plugin$key } from './__generated__/useRulePack_plugin.graphql';

function parsePack(pack: string | undefined): PluginPack | null {
  try {
    return pack === undefined ? null : (JSON.parse(pack) as PluginPack);
  } catch {
    return null;
  }
}

export function useRulePack(plugin: useRulePack_plugin$key | null | undefined): PluginPack | null {
  const data = useFragment(
    graphql`
      fragment useRulePack_plugin on RulePlugin {
        pack
      }
    `,
    plugin,
  );
  const source = data?.pack;

  return useMemo(() => parsePack(source), [source]);
}
