import { describe, expect, it } from 'vitest';

import type { Grant, OpenChoice } from '@lorewyrm/plugin-api';

import { type BlockChoice, equipmentBlocks, startingMoney } from './equipment-blocks';

const coins = (amount: number): Grant => ({ type: 'currency', currency: 'mk', amount });
const instrument = { id: 'instrument', type: 'pick' as const, count: 1, from: { types: ['tool'] } };

function kit(owner: string, packageGrants: Grant[]): OpenChoice {
  return {
    key: `${owner}#kit`,
    choice: {
      id: 'kit',
      type: 'pick',
      count: 1,
      options: [
        { id: 'a', grants: packageGrants },
        { id: 'coins', grants: [coins(50)] },
      ],
    },
  };
}

function pick(id: string, grantsOfOptions: Record<string, OpenChoice['choice'][]>): OpenChoice {
  const options = Object.entries(grantsOfOptions).map(([option, choices]) => ({
    id: option,
    grants: choices.map((choice): Grant => ({ type: 'choice', choice })),
  }));
  return { key: `demo:role:drover#${id}`, choice: { id, type: 'pick', count: 1, options } };
}

type Shown = { key: string; at: Record<string, Shown[]> };

const shownOf = ({ open, nestedByOption }: BlockChoice): Shown => ({
  key: open.choice.id,
  at: Object.fromEntries([...nestedByOption].map(([option, inner]) => [option, inner.map(shownOf)])),
});

const role = kit('demo:role:drover', [{ type: 'choice', choice: instrument }, coins(15)]);
const home = kit('demo:home:dune', [coins(14)]);
const granted: OpenChoice = { key: 'demo:role:drover#instrument', choice: instrument };

describe('equipmentBlocks', () => {
  it('makes a block for each entry and puts a granted choice at its option', () => {
    const blocks = equipmentBlocks([role, granted, home], {});

    expect(blocks.map(({ ownerId }) => ownerId)).toEqual(['demo:role:drover', 'demo:home:dune']);
    expect(blocks[0]!.choices.map(({ open }) => open)).toEqual([role]);
    expect([...blocks[0]!.choices[0]!.nestedByOption]).toEqual([['a', [{ open: granted, nestedByOption: new Map() }]]]);
    expect(blocks[1]!.choices[0]!.nestedByOption.size).toBe(0);
  });

  it('does not nest a choice under an option of another entry', () => {
    const other = { ...granted, key: 'demo:home:dune#instrument' };

    expect(equipmentBlocks([role, other], {}).map(({ choices }) => choices.map(({ open }) => open))).toEqual([
      [role],
      [other],
    ]);
  });

  it('puts a choice of any depth at the option that opens it', () => {
    const dye = pick('dye', { red: [] });
    const cloth = pick('cloth', { silk: [dye.choice] });
    const outer = pick('kit', { a: [cloth.choice] });

    const [block] = equipmentBlocks([dye, outer, cloth], {});

    expect(block!.choices.map(shownOf)).toEqual([
      { key: 'kit', at: { a: [{ key: 'cloth', at: { silk: [{ key: 'dye', at: {} }] } }] } },
    ]);
  });

  it('puts a choice that several options grant at the picked one', () => {
    const tool = pick('tool', { awl: [] });
    const outer = pick('kit', { a: [tool.choice], b: [tool.choice] });
    const other = pick('spare', { c: [tool.choice] });
    const shown = (choices: Parameters<typeof equipmentBlocks>[1]) =>
      equipmentBlocks([outer, other, tool], choices)[0]!.choices.map(shownOf);
    const inner = [{ key: 'tool', at: {} }];

    expect(shown({ [outer.key]: { options: ['b'] } })).toEqual([
      { key: 'kit', at: { b: inner } },
      { key: 'spare', at: {} },
    ]);
    expect(shown({ [other.key]: { options: ['c'] } })).toEqual([
      { key: 'kit', at: {} },
      { key: 'spare', at: { c: inner } },
    ]);
  });

  it('drops no choice when two grant each other', () => {
    const first = pick('first', { a: [pick('second', {}).choice] });
    const second = pick('second', { b: [pick('first', {}).choice] });

    expect(equipmentBlocks([first, second], {})[0]!.choices.map(shownOf)).toEqual([
      { key: 'first', at: { a: [{ key: 'second', at: {} }] } },
    ]);
  });
});

describe('startingMoney', () => {
  it('adds the coins of the picked packages and names what each entry gives', () => {
    const picks = { [role.key]: { options: ['a'] }, [home.key]: { options: ['coins'] } };

    expect(startingMoney([role, home], picks)).toEqual([
      {
        currency: 'mk',
        total: 65,
        parts: [
          { source: { kind: 'choice', ownerId: 'demo:role:drover' }, amount: 15 },
          { source: { kind: 'choice', ownerId: 'demo:home:dune' }, amount: 50 },
        ],
      },
    ]);
  });

  it('adds what the purse of the shop holds beyond the picked packages', () => {
    const picks = { [role.key]: { options: ['a'] } };
    const budget = [
      { currency: 'mk', amount: 15 },
      { currency: 'mk', amount: 675 },
    ];

    expect(startingMoney([role], picks, budget)).toEqual([
      {
        currency: 'mk',
        total: 690,
        parts: [
          { source: { kind: 'choice', ownerId: 'demo:role:drover' }, amount: 15 },
          { source: { kind: 'shop' }, amount: 675 },
        ],
      },
    ]);
  });

  it('is empty before a package is picked', () => {
    expect(startingMoney([role, home], {})).toEqual([]);
  });
});
