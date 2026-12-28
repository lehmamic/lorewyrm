import { describe, expect, it } from 'vitest';

import type { Grant, OpenChoice } from '@lorewyrm/plugin-api';

import { equipmentBlocks, startingMoney } from './equipment-blocks';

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

const role = kit('demo:role:drover', [{ type: 'choice', choice: instrument }, coins(15)]);
const home = kit('demo:home:dune', [coins(14)]);
const granted: OpenChoice = { key: 'demo:role:drover#instrument', choice: instrument };

describe('equipmentBlocks', () => {
  it('makes a block for each entry and puts a granted choice at its option', () => {
    const blocks = equipmentBlocks([role, granted, home]);

    expect(blocks.map(({ ownerId }) => ownerId)).toEqual(['demo:role:drover', 'demo:home:dune']);
    expect(blocks[0]!.choices.map(({ open }) => open)).toEqual([role]);
    expect([...blocks[0]!.choices[0]!.nestedByOption]).toEqual([['a', [granted]]]);
    expect(blocks[1]!.choices[0]!.nestedByOption.size).toBe(0);
  });

  it('does not nest a choice under an option of another entry', () => {
    const other = { ...granted, key: 'demo:home:dune#instrument' };

    expect(equipmentBlocks([role, other]).map(({ choices }) => choices.map(({ open }) => open))).toEqual([
      [role],
      [other],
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
          { ownerId: 'demo:role:drover', amount: 15 },
          { ownerId: 'demo:home:dune', amount: 50 },
        ],
      },
    ]);
  });

  it('is empty before a package is picked', () => {
    expect(startingMoney([role, home], {})).toEqual([]);
  });
});
