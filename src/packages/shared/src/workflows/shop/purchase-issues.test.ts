import { describe, expect, it, vi } from 'vitest';

import type { CharacterDraft, CharacterEntry, Entry, Shop, Workflow } from '@lorewyrm/plugin-api';

import { purchaseIssues } from './purchase-issues';

const rope: Entry = {
  id: 'demo:gear:rope',
  type: 'gear',
  name: { en: 'Rope' },
  data: { cost: { amount: 5, currency: 'c' } },
};

function shopWith(coins: number): Shop {
  return {
    entries: { types: ['gear'] },
    price: 'cost',
    currencies: [{ key: 'c', label: { en: 'C' }, value: 1 }],
    budget: [{ currency: 'c', amount: coins }],
  };
}

const ropes = (quantity: number): CharacterEntry => ({ id: rope.id, as: 'purchased', quantity });

const character = (entries: CharacterEntry[], level = 1): CharacterDraft => ({
  systemId: 'demo',
  level,
  values: {},
  choices: {},
  entries,
});

const workflow: Pick<Workflow, 'steps'> = {
  steps: [
    { id: 'pack', kind: 'equipment', label: { en: 'Pack' } },
    { id: 'trade', kind: 'equipment', label: { en: 'Trade' } },
    { id: 'notes', kind: 'text', label: { en: 'Notes' } },
  ],
};

const texts = {
  short: (_: Shop, missing: number) => `short ${missing}`,
  notSold: (name: unknown) => `not sold ${JSON.stringify(name)}`,
  closed: () => 'closed',
};

type Asked = {
  now: CharacterDraft;
  finished?: CharacterDraft | null;
  step?: string;
  // The money of the shop in the step 'trade' for this character, none where there is no shop.
  money?: (of: CharacterDraft) => number | null;
};

async function issuesOf({ now, finished = null, step = 'trade', money = () => 12 }: Asked) {
  const issues = await purchaseIssues(
    {
      workflow,
      stepId: step,
      character: now,
      finished,
      shopOf: (of, owner) => {
        const coins = of === 'trade' ? money(owner) : null;
        return Promise.resolve(coins === null ? undefined : shopWith(coins));
      },
      resolve: () => Promise.resolve((id) => (id === rope.id ? rope : null)),
    },
    texts,
  );
  return issues.map(({ message }) => message);
}

describe('the problems of purchases', () => {
  it('has none without purchases and does not ask the plugin', async () => {
    const shopOf = vi.fn();
    const issues = await purchaseIssues(
      { workflow, stepId: 'trade', character: character([]), finished: null, shopOf, resolve: vi.fn() },
      texts,
    );

    expect(issues).toEqual([]);
    expect(shopOf).not.toHaveBeenCalled();
  });

  it('names the missing money', async () => {
    await expect(issuesOf({ now: character([ropes(3)]) })).resolves.toEqual(['short 3']);
  });

  it('leaves unchanged purchases of a finished character alone after a price rose', async () => {
    const finished = character([ropes(3)]);

    await expect(issuesOf({ now: character([ropes(3)], 2), finished })).resolves.toEqual([]);
  });

  it('counts them again once the budget is smaller than it was', async () => {
    const finished = character([ropes(3)]);
    const money = (of: CharacterDraft) => (of === finished ? 20 : 12);

    await expect(issuesOf({ now: character([ropes(3)], 2), finished, money })).resolves.toEqual(['short 3']);
  });

  it('counts changed purchases of a finished character', async () => {
    const finished = character([ropes(4)]);

    await expect(issuesOf({ now: character([ropes(3)]), finished })).resolves.toEqual(['short 3']);
  });

  it('keeps purchases as they were where no step has a shop, and says so once', async () => {
    const finished = character([ropes(1)]);
    const money = () => null;

    await expect(issuesOf({ now: finished, finished, money, step: 'pack' })).resolves.toEqual([]);
    await expect(issuesOf({ now: character([ropes(2)]), finished, money, step: 'pack' })).resolves.toEqual(['closed']);
    await expect(issuesOf({ now: character([ropes(2)]), finished, money })).resolves.toEqual([]);
    await expect(issuesOf({ now: character([ropes(2)]), finished, step: 'pack' })).resolves.toEqual([]);
  });

  it('says nothing in a step of another kind', async () => {
    await expect(issuesOf({ now: character([ropes(30)]), step: 'notes' })).resolves.toEqual([]);
  });
});
