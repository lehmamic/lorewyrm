import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import type { DerivedStats } from '@lorewyrm/plugin-api';

import { addEntry, addOwnItem, type InventoryContent } from '../character-sheet/inventory-rows';
import { addingPatches } from '../character-sheet/inventory-taking-off';
import type { PatchOf } from '../character-sheet/merge-patch';
import { shownItems } from '../character-sheet/sheet-content';
import { useChangeCharacterPlayMutation } from '../characters/use-change-character-play-mutation';
import { parsePlay } from '../characters/use-character-play';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { FailureKind, MutationError } from '../relay/failure';
import { useMutationQueue } from '../relay/use-mutation-queue';
import type { useGiveLootQuery } from './__generated__/useGiveLootQuery.graphql';
import { useCharacterQueue } from './character-queue';
import { lootKeyOf, type LootMark, markOf } from './fight-loot';
import type { FightLootMarks } from './use-fight-loot-marks';

const query = graphql`
  query useGiveLootQuery($characterId: ID!) {
    character(id: $characterId) {
      id
      play
      calculation {
        stats
      }
    }
  }
`;

export type LootRecipient = { readonly id: string; readonly name: string };

export type LootGift = {
  recipient: LootRecipient;
  // As the toast names it
  what: string;
  item: { entry: string; quantity: number } | { name: string; quantity: number };
  units: readonly LootMark[];
};

export function useGiveLoot({ loadMarks, save, whilePending, changeCurrent }: FightLootMarks) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const environment = useRelayEnvironment();
  const { execute } = useChangeCharacterPlayMutation();
  const ownQueue = useMutationQueue();
  const { enqueue } = useCharacterQueue() ?? ownQueue;
  const showError = useErrorToast();
  const showUndo = useUndoToast();

  const load = useCallback(
    async ({ id, name }: LootRecipient): Promise<InventoryContent> => {
      const data = await fetchQuery<useGiveLootQuery>(environment, query, { characterId: id }).toPromise();
      const character = data?.character;
      const play = parsePlay(character?.play);
      const stats = character?.calculation?.stats;

      // Why: the first change stores the starting equipment, which only the calculation knows.
      if (!character || (!play.inventory && !stats)) {
        const message = character
          ? t`The inventory of ${name} is not ready yet. Open the character sheet, then try again.`
          : t`This character no longer exists`;
        throw new MutationError({ kind: FailureKind.Refused, message }, message);
      }
      return { character: { play }, data: { stats: stats ? (JSON.parse(stats) as DerivedStats) : { values: {} } } };
    },
    [environment, t],
  );

  const takeBack = useCallback(
    async (recipient: LootRecipient, undoPatch: PatchOf) => {
      const { character } = await load(recipient);
      const patch = undoPatch(character.play ?? {});
      if (Object.keys(patch).length > 0) {
        await execute({ input: { id: recipient.id, patch: JSON.stringify(patch) }, locale });
      }
    },
    [execute, load, locale],
  );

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

      const undo = async (undoPatch: PatchOf) => {
        await enqueue(() => takeBack(recipient, undoPatch));
        await reopen();
      };

      const give = async () => {
        const current = await loadMarks();
        if (current.some((mark) => mark.isHandedOut && keys.has(lootKeyOf(mark)))) {
          const message = t`This loot was handed out in the meantime.`;
          throw new MutationError({ kind: FailureKind.Refused, message }, message);
        }
        const content = await load(recipient);
        const items = shownItems({ ...content, find: () => null });
        const { quantity } = item;
        const changes =
          'entry' in item ? addEntry(items, item.entry, quantity) : addOwnItem(items, item.name, quantity);
        const { patch, undoPatch } = addingPatches(content, changes);
        await execute({ input: { id, patch: JSON.stringify(patch) }, locale });
        try {
          await save(given);
        } catch (error) {
          await takeBack(recipient, undoPatch).catch(showError);
          // The mark may be saved although its answer was lost
          await reopen().catch(showError);
          throw error;
        }
        showUndo({ title: t`${name} received ${what}`, onUndo: () => void undo(undoPatch).catch(showError) });
      };

      void whilePending(given, () => enqueue(give)).catch(showError);
    },
    [changeCurrent, enqueue, execute, load, loadMarks, locale, save, showError, showUndo, t, takeBack, whilePending],
  );
}
