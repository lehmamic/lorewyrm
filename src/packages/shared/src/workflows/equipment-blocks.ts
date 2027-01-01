import { type CharacterDraft, chosenOptions, type OpenChoice, type Shop } from '@lorewyrm/plugin-api';

import { openerOf, ownerOfKey } from '../features/chosen-lists';

export type BlockChoice = { open: OpenChoice; nestedByOption: ReadonlyMap<string, BlockChoice[]> };

export type EquipmentBlock = { ownerId: string | null; choices: BlockChoice[] };

export type StartingMoney = {
  currency: string;
  total: number;
  parts: { source: MoneySource; amount: number }[];
};

// What the shop counts beyond the chosen options, such as the gold of a higher start level
export type MoneySource = { kind: 'choice'; ownerId: string | null } | { kind: 'shop' };

// A choice that an option grants stands at that option, the others are grouped by the entry that asks them.
export function equipmentBlocks(
  choices: readonly OpenChoice[],
  selections: CharacterDraft['choices'],
): EquipmentBlock[] {
  const asked = choices.map((open) => ({ open, opened: openerOf(open, choices, selections) }));
  const placed = new Set<string>();
  const place = (open: OpenChoice): BlockChoice => {
    placed.add(open.key);
    const nestedByOption = new Map<string, BlockChoice[]>();
    for (const { open: inner, opened } of asked) {
      if (opened?.opener.key === open.key && !placed.has(inner.key)) {
        nestedByOption.set(opened.optionId, [...(nestedByOption.get(opened.optionId) ?? []), place(inner)]);
      }
    }
    return { open, nestedByOption };
  };
  const blocks = new Map<string | null, BlockChoice[]>();
  // Choices that grant each other have no outer one, the first of them stands for itself.
  for (const { open } of [...asked.filter(({ opened }) => !opened), ...asked]) {
    if (!placed.has(open.key)) {
      const ownerId = ownerOfKey(open.key);
      blocks.set(ownerId, [...(blocks.get(ownerId) ?? []), place(open)]);
    }
  }
  return [...blocks].map(([ownerId, placedChoices]) => ({ ownerId, choices: placedChoices }));
}

export function startingMoney(
  choices: readonly OpenChoice[],
  selections: CharacterDraft['choices'],
  budget: Shop['budget'] = [],
): StartingMoney[] {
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
  const currencies = new Set([...amounts.keys(), ...budget.map(({ currency }) => currency)]);
  return [...currencies].flatMap((currency) => {
    const parts: StartingMoney['parts'] = [...(amounts.get(currency) ?? [])].map(([ownerId, amount]) => ({
      source: { kind: 'choice', ownerId },
      amount,
    }));
    const granted = sumOf(parts);
    const rest = sumOf(budget.filter((coins) => coins.currency === currency)) - granted;
    if (rest > 0) {
      parts.push({ source: { kind: 'shop' }, amount: rest });
    }
    return parts.length > 0 ? [{ currency, total: sumOf(parts), parts }] : [];
  });
}

function sumOf(values: readonly { amount: number }[]): number {
  return values.reduce((total, { amount }) => total + amount, 0);
}
