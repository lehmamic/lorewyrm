import { type CharacterDraft, chosenOptions, type OpenChoice } from '@lorewyrm/plugin-api';

import { openerOf, ownerOfKey } from '../features/chosen-lists';

export type BlockChoice = { open: OpenChoice; nestedByOption: ReadonlyMap<string, OpenChoice[]> };

export type EquipmentBlock = { ownerId: string | null; choices: BlockChoice[] };

export type StartingMoney = {
  currency: string;
  total: number;
  parts: { ownerId: string | null; amount: number }[];
};

// A choice that an option grants stands at that option, the others are grouped by the entry that asks them.
export function equipmentBlocks(choices: readonly OpenChoice[]): EquipmentBlock[] {
  const nested = new Map<string, Map<string, OpenChoice[]>>();
  const tops: OpenChoice[] = [];
  for (const open of choices) {
    const opened = openerOf(open, choices);
    if (!opened) {
      tops.push(open);
      continue;
    }
    const byOption = nested.get(opened.opener.key) ?? new Map<string, OpenChoice[]>();
    byOption.set(opened.optionId, [...(byOption.get(opened.optionId) ?? []), open]);
    nested.set(opened.opener.key, byOption);
  }
  const blocks = new Map<string | null, BlockChoice[]>();
  for (const open of tops) {
    const ownerId = ownerOfKey(open.key);
    blocks.set(ownerId, [...(blocks.get(ownerId) ?? []), { open, nestedByOption: nested.get(open.key) ?? new Map() }]);
  }
  return [...blocks].map(([ownerId, asked]) => ({ ownerId, choices: asked }));
}

export function startingMoney(choices: readonly OpenChoice[], selections: CharacterDraft['choices']): StartingMoney[] {
  const amounts = new Map<string, Map<string | null, number>>();
  for (const { key, choice } of choices) {
    const ownerId = ownerOfKey(key);
    for (const grant of chosenOptions(choice, selections[key]).flatMap(({ grants = [] }) => grants)) {
      if (grant.type === 'currency') {
        const byOwner = amounts.get(grant.currency) ?? new Map<string | null, number>();
        amounts.set(grant.currency, byOwner.set(ownerId, (byOwner.get(ownerId) ?? 0) + grant.amount));
      }
    }
  }
  return [...amounts].map(([currency, byOwner]) => {
    const parts = [...byOwner].map(([ownerId, amount]) => ({ ownerId, amount }));
    return { currency, total: parts.reduce((total, { amount }) => total + amount, 0), parts };
  });
}
