import { useCallback, useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import { useQueuedValues } from '../relay/use-queued-values';
import type { useSessionPresence_session$key } from './__generated__/useSessionPresence_session.graphql';
import { useSetSessionCharacterPresenceMutation } from './use-set-session-character-presence-mutation';

export function useSessionPresence(sessionRef: useSessionPresence_session$key, characterIds: readonly string[]) {
  const { id: sessionId, run } = useFragment(
    graphql`
      fragment useSessionPresence_session on Session {
        id
        run {
          absentCharacterIds
        }
      }
    `,
    sessionRef,
  );
  const { execute } = useSetSessionCharacterPresenceMutation();
  const hasRun = run != null;
  const absentIds = run?.absentCharacterIds;
  const isSavedPresent = useCallback((id: string) => !absentIds?.includes(id), [absentIds]);
  const saved = useMemo(
    () => new Map(characterIds.map((id) => [id, isSavedPresent(id)])),
    [characterIds, isSavedPresent],
  );
  const save = useCallback(
    (characterId: string, isPresent: boolean) =>
      execute({ input: { id: sessionId, characterId, isPresent }, isFirstOfRun: !hasRun }),
    [execute, hasRun, sessionId],
  );
  const load = useCallback((id: string) => Promise.resolve(isSavedPresent(id)), [isSavedPresent]);
  const { values, change } = useQueuedValues(saved, save, load);

  return {
    isPresent: (id: string) => values.get(id) ?? true,
    setPresent: (id: string, isPresent: boolean) => change(id, () => isPresent),
  };
}
