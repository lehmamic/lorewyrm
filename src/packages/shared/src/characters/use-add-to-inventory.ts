import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import type { DerivedStats } from '@lorewyrm/plugin-api';

import {
  addEntry,
  addOwnItem,
  type InventoryChanges,
  type InventoryContent,
  inventoryPatches,
} from '../character-sheet/inventory-rows';
import { addingPatches } from '../character-sheet/inventory-taking-off';
import { mergePatch, type PatchOf } from '../character-sheet/merge-patch';
import { shownItems } from '../character-sheet/sheet-content';
import { useLocale } from '../i18n/locale-provider';
import { FailureKind, MutationError } from '../relay/failure';
import type { useAddToInventoryQuery } from './__generated__/useAddToInventoryQuery.graphql';
import { useChangeCharacterPlayMutation } from './use-change-character-play-mutation';
import { parsePlay } from './use-character-play';

const query = graphql`
  query useAddToInventoryQuery($characterId: ID!) {
    character(id: $characterId) {
      id
      play
      calculation {
        stats
      }
    }
  }
`;

export type InventoryRecipient = { readonly id: string; readonly name: string };

export type InventoryAddition = { entry: string; quantity: number } | { name: string; quantity: number };

const noEntry = () => null;

function changesOf(content: InventoryContent, additions: readonly InventoryAddition[]): InventoryChanges {
  return additions.reduce<InventoryChanges>((changes, addition) => {
    const play = mergePatch(content.character.play ?? {}, inventoryPatches(content, changes).patch);
    const items = shownItems({ character: { play }, data: content.data, find: noEntry });
    const next =
      'entry' in addition
        ? addEntry(items, addition.entry, addition.quantity)
        : addOwnItem(items, addition.name, addition.quantity);
    const merged = Object.entries(next).map(([id, change]) => [id, { ...changes[id], ...change }]);

    return { ...changes, ...Object.fromEntries(merged) };
  }, {});
}

/**
 * Adds several items in one patch. Returns how to take exactly these out again, from what is carried then.
 * The caller puts both into its queue of changes to characters.
 */
export function useAddToInventory() {
  const { t } = useLingui();
  const { locale } = useLocale();
  const environment = useRelayEnvironment();
  const { execute } = useChangeCharacterPlayMutation();

  const load = useCallback(
    async ({ id, name }: InventoryRecipient): Promise<InventoryContent> => {
      const data = await fetchQuery<useAddToInventoryQuery>(environment, query, { characterId: id }).toPromise();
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
    async (recipient: InventoryRecipient, undoPatch: PatchOf) => {
      const { character } = await load(recipient);
      const patch = undoPatch(character.play ?? {});
      if (Object.keys(patch).length > 0) {
        await execute({ input: { id: recipient.id, patch: JSON.stringify(patch) }, locale });
      }
    },
    [execute, load, locale],
  );

  return useCallback(
    async (recipient: InventoryRecipient, additions: readonly InventoryAddition[]) => {
      const content = await load(recipient);
      const { patch, undoPatch } = addingPatches(content, changesOf(content, additions));
      await execute({ input: { id: recipient.id, patch: JSON.stringify(patch) }, locale });

      return () => takeBack(recipient, undoPatch);
    },
    [execute, load, locale, takeBack],
  );
}
