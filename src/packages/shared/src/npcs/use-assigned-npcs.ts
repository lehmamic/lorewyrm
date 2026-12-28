import { graphql, useFragment } from 'react-relay';

import type { useAssignedNpcs_article$key } from './__generated__/useAssignedNpcs_article.graphql';

// The mutation selects the same fragment: a field it leaves out would keep the value of another NPC
export function useAssignedNpcs(article: useAssignedNpcs_article$key | null | undefined) {
  const loaded = useFragment(
    graphql`
      fragment useAssignedNpcs_article on Article {
        assignedNpcs {
          npcId
          name
          role
          sourceId
          sourceName
        }
      }
    `,
    article ?? null,
  );

  return loaded?.assignedNpcs ?? [];
}
