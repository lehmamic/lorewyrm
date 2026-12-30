import { useLingui } from '@lingui/react/macro';
import { useCallback, useState } from 'react';
import { useRelayEnvironment } from 'react-relay';

import { toast, Tone } from '@lorewyrm/design-system';

import { callTurn, undoCall } from '../character-sheet/holding/holding-patches';
import type { PatchOf } from '../character-sheet/merge-patch';
import { useErrorMessage } from '../feedback/use-error-message';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { useChangeCharacterPlayMutation } from './use-change-character-play-mutation';
import { fetchPlay } from './use-character-play';

type Called = { id: string; name: string };

// Calls a turn for several characters at once, a failure of one does not hold up the others. One undo takes back all that were called.
export function useCallTurns() {
  const { t } = useLingui();
  const { locale } = useLocale();
  const environment = useRelayEnvironment();
  const { execute: changePlay } = useChangeCharacterPlayMutation();
  const showUndo = useUndoToast();
  const messageOf = useErrorMessage();
  const [isProcessing, setIsProcessing] = useState(false);

  const execute = useCallback(
    async (characters: readonly Called[]) => {
      const changeAll = async (all: readonly Called[], patchOf: PatchOf) => {
        const changed: Called[] = [];
        for (const character of all) {
          const { id, name } = character;
          try {
            const patch = patchOf(await fetchPlay(environment, id));
            if (Object.keys(patch).length > 0) {
              await changePlay({ input: { id, patch: JSON.stringify(patch) }, locale });
            }
            changed.push(character);
          } catch (error) {
            toast({ title: t`${name} was not changed`, description: messageOf(error), tone: Tone.Danger });
          }
        }
        return changed;
      };

      setIsProcessing(true);
      const called = await changeAll(characters, callTurn);
      setIsProcessing(false);
      if (called.length > 0) {
        showUndo({ title: t`Turn called`, onUndo: () => void changeAll(called, undoCall) });
      }
    },
    [changePlay, environment, locale, messageOf, showUndo, t],
  );

  return { execute, isProcessing };
}
