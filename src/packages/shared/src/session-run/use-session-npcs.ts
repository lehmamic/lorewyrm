import { graphql, useFragment } from 'react-relay';

import type { useSessionNpcs_session$key } from './__generated__/useSessionNpcs_session.graphql';

export function useSessionNpcs(sessionRef: useSessionNpcs_session$key) {
  const { id, run } = useFragment(
    graphql`
      fragment useSessionNpcs_session on Session {
        id
        run {
          npcs {
            sceneId
            npcId
            name
          }
        }
      }
    `,
    sessionRef,
  );

  return { sessionId: id, hasRun: run != null, npcs: run?.npcs ?? [] };
}
