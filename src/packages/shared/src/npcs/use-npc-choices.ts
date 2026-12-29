import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import type { useNpcChoices_campaign$key } from './__generated__/useNpcChoices_campaign.graphql';

export type NpcChoice = { id: string; name: string; role: string | null; searchTexts: readonly string[] };

export function useNpcChoices(campaign: useNpcChoices_campaign$key | null | undefined): readonly NpcChoice[] {
  const loaded = useFragment(
    graphql`
      fragment useNpcChoices_campaign on Campaign {
        npcs {
          articleId
          name
          role
          searchTexts
        }
      }
    `,
    campaign ?? null,
  );

  return useMemo(
    () =>
      loaded?.npcs.map(({ articleId, name, role, searchTexts }) => ({
        id: articleId,
        name,
        role: role ?? null,
        searchTexts,
      })) ?? [],
    [loaded],
  );
}
