import { useCallback, useMemo, useRef, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import type { CharacterPlay } from '@lorewyrm/plugin-api';

import { inversePatch, mergePatch, type PlayPatch } from '../character-sheet/merge-patch';
import type { SheetPlay, UndoableChange } from '../character-sheet/sheet-play';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { type MutationQueue, useMutationQueue } from '../relay/use-mutation-queue';
import type { useCharacterPlayQuery } from './__generated__/useCharacterPlayQuery.graphql';
import { useChangeCharacterPlayMutation } from './use-change-character-play-mutation';

type PatchOf = (current: CharacterPlay) => PlayPatch;
type PendingPatch = { number: number; patchOf: PatchOf };

const query = graphql`
  query useCharacterPlayQuery($characterId: ID!) {
    character(id: $characterId) {
      id
      play
    }
  }
`;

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
  const showUndo = useUndoToast();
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
      void saveWhilePending(patchOf, async (number) => {
        const data = await fetchQuery<useCharacterPlayQuery>(environment, query, { characterId: id }).toPromise();
        const patch = patchOf(parsePlay(data?.character?.play));
        setPending((current) =>
          current.map((candidate) => (candidate.number === number ? { number, patchOf: () => patch } : candidate)),
        );
        await send(patch);
      }),
    [environment, id, saveWhilePending, send],
  );

  const play = useMemo(
    (): SheetPlay => ({
      isFrozen,
      change: (patch) => void save(patch),
      changeWithUndo: ({
        title,
        description,
        patch,
        undoPatch = inversePatch(values, patch),
        onSaved,
        onUndone,
      }: UndoableChange) =>
        void save(patch).then((isSaved) => {
          if (!isSaved) {
            return;
          }
          onSaved?.();
          showUndo({
            title,
            description,
            onUndo: () => {
              onUndone?.();
              void save(undoPatch);
            },
          });
        }),
    }),
    [isFrozen, save, showUndo, values],
  );

  return { values, play, changeCurrent, enqueue, isSaving: isProcessing };
}
