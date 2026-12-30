import { useCallback, useMemo, useRef, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';
import type { Environment } from 'relay-runtime';

import type { CharacterPlay } from '@lorewyrm/plugin-api';

import { mergePatch, type PatchOf, type PlayPatch } from '../character-sheet/merge-patch';
import { useUndoableSheetPlay } from '../character-sheet/use-undoable-sheet-play';
import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { type MutationQueue, useMutationQueue } from '../relay/use-mutation-queue';
import type { useCharacterPlayQuery } from './__generated__/useCharacterPlayQuery.graphql';
import { useChangeCharacterPlayMutation } from './use-change-character-play-mutation';

type PendingPatch = { number: number; patchOf: PatchOf };

const query = graphql`
  query useCharacterPlayQuery($characterId: ID!) {
    character(id: $characterId) {
      id
      play
    }
  }
`;

export async function fetchPlay(environment: Environment, characterId: string): Promise<CharacterPlay> {
  const data = await fetchQuery<useCharacterPlayQuery>(environment, query, { characterId }).toPromise();
  return parsePlay(data?.character?.play);
}

export const parsePlay = (saved: string | null | undefined) => (saved ? (JSON.parse(saved) as CharacterPlay) : {});

export function useCharacterPlay(
  id: string,
  saved: string | null | undefined,
  isFrozen: boolean,
  sharedQueue: MutationQueue | null = null,
) {
  const { locale } = useLocale();
  const environment = useRelayEnvironment();
  const { execute } = useChangeCharacterPlayMutation();
  const ownQueue = useMutationQueue();
  const { enqueue, isProcessing } = sharedQueue ?? ownQueue;
  const showError = useErrorToast();
  const [pending, setPending] = useState<readonly PendingPatch[]>([]);
  const lastNumber = useRef(0);
  const stored = useMemo(() => parsePlay(saved), [saved]);
  const values = useMemo(
    () => pending.reduce((current, { patchOf }) => mergePatch(current, patchOf(current)), stored),
    [pending, stored],
  );

  const saveWhilePending = useCallback(
    async (patchOf: PatchOf, task: (number: number) => Promise<unknown>): Promise<boolean> => {
      const number = ++lastNumber.current;
      setPending((current) => [...current, { number, patchOf }]);
      try {
        await enqueue(() => task(number));
        return true;
      } catch (error) {
        showError(error);
        return false;
      } finally {
        setPending((current) => current.filter((candidate) => candidate.number !== number));
      }
    },
    [enqueue, showError],
  );

  const send = useCallback(
    (patch: PlayPatch) => execute({ input: { id, patch: JSON.stringify(patch) }, locale }),
    [execute, id, locale],
  );

  const save = useCallback(
    async (patch: PlayPatch): Promise<boolean> =>
      Object.keys(patch).length === 0 ||
      saveWhilePending(
        () => patch,
        () => send(patch),
      ),
    [saveWhilePending, send],
  );

  const changeCurrent = useCallback(
    (patchOf: PatchOf) =>
      saveWhilePending(patchOf, async (number) => {
        const patch = patchOf(await fetchPlay(environment, id));
        setPending((current) =>
          current.map((candidate) => (candidate.number === number ? { number, patchOf: () => patch } : candidate)),
        );
        await send(patch);
      }),
    [environment, id, saveWhilePending, send],
  );

  const play = useUndoableSheetPlay({ values, isFrozen, save, changeCurrent });

  return { values, play, changeCurrent, enqueue, isSaving: isProcessing };
}
