import { useEffect } from 'react';
import { fetchQuery, graphql, useFragment, useRelayEnvironment } from 'react-relay';

import { useNpcChoices } from '../npcs/use-npc-choices';
import type { useLineUpSources_campaign$key } from './__generated__/useLineUpSources_campaign.graphql';
import type { useLineUpSourcesQuery } from './__generated__/useLineUpSourcesQuery.graphql';

const query = graphql`
  query useLineUpSourcesQuery($id: ID!, $campaignId: ID!) {
    encounter(id: $id) {
      ...fightTracker_encounter
    }
    campaign(id: $campaignId) {
      ...fightTracker_campaign
    }
  }
`;

export function useLineUpSources(campaignRef: useLineUpSources_campaign$key, entryTypes: readonly string[] | null) {
  const campaign = useFragment(
    graphql`
      fragment useLineUpSources_campaign on Campaign {
        id
        ruleSystem {
          id
        }
        statblocks {
          id
          name
        }
        ...useNpcChoices_campaign
      }
    `,
    campaignRef,
  );

  return {
    scope: { campaignId: campaign.id, systemId: campaign.ruleSystem.id, types: entryTypes },
    statblocks: campaign.statblocks,
    npcs: useNpcChoices(campaign),
  };
}

export type LineUpSources = ReturnType<typeof useLineUpSources>;

export function useRefreshLineUp(campaignId: string, encounterId: string) {
  const environment = useRelayEnvironment();

  useEffect(() => {
    const subscription = fetchQuery<useLineUpSourcesQuery>(environment, query, {
      id: encounterId,
      campaignId,
    }).subscribe({
      // Without a connection the line-up shows what the page has loaded
      error: () => undefined,
    });
    return () => subscription.unsubscribe();
  }, [campaignId, encounterId, environment]);
}
