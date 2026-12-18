import { useCallback, useMemo, useRef, useState } from 'react';

import type { CharacterPlay } from '@dm-tool/system-api';

import { inversePatch, mergePatch, type PlayPatch } from '../character-sheet/merge-patch';
import type { SheetPlay, UndoableChange } from '../character-sheet/sheet-play';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { useMutationQueue } from '../relay/use-mutation-queue';
import { useChangeCharacterPlayMutation } from './use-change-character-play-mutation';

type PendingPatch = { number: number; patch: PlayPatch };

export function useCharacterPlay(id: string, saved: string | null | undefined, isFrozen: boolean) {
  const { locale } = useLocale();
  const { execute } = useChangeCharacterPlayMutation();
  const { enqueue, isProcessing } = useMutationQueue();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const [pending, setPending] = useState<readonly PendingPatch[]>([]);
  const lastNumber = useRef(0);
  const stored = useMemo(() => (saved ? (JSON.parse(saved) as CharacterPlay) : {}), [saved]);
  const values = useMemo(
    () => pending.reduce((current, { patch }) => mergePatch(current, patch), stored),
    [pending, stored],
  );

  const save = useCallback(
    async (patch: PlayPatch): Promise<boolean> => {
      if (Object.keys(patch).length === 0) {
        return true;
      }
      const number = ++lastNumber.current;
      setPending((current) => [...current, { number, patch }]);
      try {
        await enqueue(() => execute({ input: { id, patch: JSON.stringify(patch) }, locale }));
        return true;
      } catch (error) {
        showError(error);
        return false;
      } finally {
        setPending((current) => current.filter((candidate) => candidate.number !== number));
      }
    },
    [enqueue, execute, id, locale, showError],
  );

  const play = useMemo(
    (): SheetPlay => ({
      isFrozen,
      change: (patch) => void save(patch),
      changeWithUndo: ({ title, description, patch, undoPatch = inversePatch(values, patch) }: UndoableChange) =>
        void save(patch).then(
          (isSaved) => isSaved && showUndo({ title, description, onUndo: () => void save(undoPatch) }),
        ),
    }),
    [isFrozen, save, showUndo, values],
  );

  return { values, play, enqueue, isSaving: isProcessing };
}
