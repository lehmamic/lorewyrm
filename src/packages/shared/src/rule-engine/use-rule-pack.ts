import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import type { PluginPack } from '@dm-tool/system-api';

import type { useRulePack_campaign$key } from './__generated__/useRulePack_campaign.graphql';

function parsePack(pack: string | undefined): PluginPack | null {
  try {
    return pack === undefined ? null : (JSON.parse(pack) as PluginPack);
  } catch {
    return null;
  }
}

export function useRulePack(campaign: useRulePack_campaign$key): PluginPack | null {
  const data = useFragment(
    graphql`
      fragment useRulePack_campaign on Campaign {
        rulePlugin {
          id
          pack
        }
      }
    `,
    campaign,
  );
  const source = data.rulePlugin?.pack;

  return useMemo(() => parsePack(source), [source]);
}
