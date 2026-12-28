import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import type { useCompanionIds_campaign$key } from './__generated__/useCompanionIds_campaign.graphql';

// The articles of the NPCs that accompany the group, they are among the characters
export function useCompanionIds(campaignRef: useCompanionIds_campaign$key): ReadonlySet<string> {
  const { characters } = useFragment(
    graphql`
      fragment useCompanionIds_campaign on Campaign {
        characters {
          companionArticleId
        }
      }
    `,
    campaignRef,
  );

  return useMemo(
    () => new Set(characters.flatMap(({ companionArticleId }) => (companionArticleId ? [companionArticleId] : []))),
    [characters],
  );
}
