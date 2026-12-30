import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { type InventoryAddition, type InventoryRecipient, useAddToInventory } from '../characters/use-add-to-inventory';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { FailureKind, MutationError } from '../relay/failure';
import { useMutationQueue } from '../relay/use-mutation-queue';
import { useCharacterQueue } from './character-queue';
import { lootKeyOf, type LootMark, markOf } from './fight-loot';
import type { FightLootMarks } from './use-fight-loot-marks';

export type LootRecipient = InventoryRecipient;

export type LootGift = {
  recipient: LootRecipient;
  // As the toast names it
  what: string;
  item: InventoryAddition;
  units: readonly LootMark[];
};

export function useGiveLoot({ loadMarks, save, whilePending, changeCurrent }: FightLootMarks) {
  const { t } = useLingui();
  const addToInventory = useAddToInventory();
  const ownQueue = useMutationQueue();
  const { enqueue } = useCharacterQueue() ?? ownQueue;
  const showError = useErrorToast();
  const showUndo = useUndoToast();

  return useCallback(
    ({ recipient, what, item, units }: LootGift) => {
      const { id, name } = recipient;
      const given = units.map((unit) => markOf(unit, { isHandedOut: true, characterId: id }));
      const keys = new Set(given.map(lootKeyOf));

      const reopen = () =>
        changeCurrent((current) =>
          current
            .filter((mark) => mark.characterId === id && keys.has(lootKeyOf(mark)))
            .map((mark) => markOf(mark, { isHandedOut: false, characterId: null })),
        );

      const undo = async (takeBack: () => Promise<void>) => {
        await enqueue(takeBack);
        await reopen();
      };

      const give = async () => {
        const current = await loadMarks();
        if (current.some((mark) => mark.isHandedOut && keys.has(lootKeyOf(mark)))) {
          const message = t`This loot was handed out in the meantime.`;
          throw new MutationError({ kind: FailureKind.Refused, message }, message);
        }
        const takeBack = await addToInventory(recipient, [item]);
        try {
          await save(given);
        } catch (error) {
          await takeBack().catch(showError);
          // The mark may be saved although its answer was lost
          await reopen().catch(showError);
          throw error;
        }
        showUndo({ title: t`${name} received ${what}`, onUndo: () => void undo(takeBack).catch(showError) });
      };

      void whilePending(given, () => enqueue(give)).catch(showError);
    },
    [addToInventory, changeCurrent, enqueue, loadMarks, save, showError, showUndo, t, whilePending],
  );
}
