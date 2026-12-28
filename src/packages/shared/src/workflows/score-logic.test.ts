import { describe, expect, it } from 'vitest';

import type { CharacterDraft, Choice, Entry, OpenChoice } from '@lorewyrm/plugin-api';

import { handOutNumber, onlyAssign } from './assign-numbers';
import { bonusesByBase, offersBonus } from './bonus-choices';
import { valuesForSpend } from './budget';
import { scoreEquation } from './score-equation';
import { suggestionAction, suggestionApplies } from './suggestion';

describe('handOutNumber', () => {
  it.each([
    ['gives a free number', {}, [2, 1], 'might', 2, { might: 2 }],
    ['takes a number from its holder', { might: 2 }, [2, 1], 'wits', 2, { wits: 2 }],
    ['swaps with the holder', { might: 2, wits: 1 }, [2, 1], 'wits', 2, { might: 1, wits: 2 }],
    ['takes a number away', { might: 2, wits: 1 }, [2, 1], 'might', 2, { wits: 1 }],
    ['keeps equal numbers while one is left', { might: 1 }, [1, 1, 1], 'wits', 1, { might: 1, wits: 1 }],
    ['takes an equal number from the last holder', { might: 1, wits: 1 }, [1, 1], 'heart', 1, { might: 1, heart: 1 }],
    ['gives the former holder nothing without a former number', { might: 2 }, [2, 1], 'wits', 2, { wits: 2 }],
  ])('%s', (_, assign, pattern, target, value, expected) => {
    expect(handOutNumber(assign, pattern, target, value)).toEqual(expected);
  });

  it('does not push the former holder over its limit', () => {
    expect(handOutNumber({ might: 2, wits: 1 }, [2, 1], 'wits', 2, () => false)).toEqual({ wits: 2 });
  });
});

describe('onlyAssign', () => {
  it('hands out equal numbers that match the open targets', () => {
    expect(onlyAssign(['might', 'wits'], [1, 1])).toEqual({ might: 1, wits: 1 });
  });

  it.each([
    ['another distribution is possible', ['might', 'wits', 'heart'], [1, 1]],
    ['the numbers differ', ['might', 'wits'], [2, 1]],
  ])('leaves it to the player when %s', (_, targets, pattern) => {
    expect(onlyAssign(targets, pattern)).toBeNull();
  });
});

const budget: Extract<Choice, { type: 'budget' }> = {
  id: 'points',
  type: 'budget',
  budget: 8,
  items: [
    { target: 'might', min: 8, costs: [0, 1, 2, 4] },
    { target: 'wits', min: 8, costs: [0, 1, 2, 4] },
  ],
};

describe('valuesForSpend', () => {
  it('reaches the values of the suggested points', () => {
    expect(valuesForSpend(budget, { might: 4 }, {})).toEqual({ spend: { might: 4 }, values: { might: 11, wits: 8 } });
  });

  it('counts from the value without the points spent before', () => {
    expect(valuesForSpend(budget, { wits: 1 }, { might: 11, wits: 8 }, { might: 4 })).toEqual({
      spend: { wits: 1 },
      values: { might: 8, wits: 9 },
    });
  });

  it('spends no more than the suggestion names', () => {
    expect(valuesForSpend(budget, { might: 3 }, {}).values['might']).toBe(10);
  });
});

const roll: Choice = { id: 'dice', type: 'roll', dice: '3d6', targets: ['might', 'wits'], arrange: 'free' };
const assign: Choice = { id: 'scores', type: 'assign', mode: 'set', targets: ['might'], patterns: [[3]] };

describe('suggestionApplies', () => {
  it('is not offered when it is what is chosen', () => {
    expect(suggestionApplies(assign, { assign: { might: 3 } }, { assign: { might: 3 } })).toBe(false);
    expect(suggestionApplies(assign, { assign: { might: 3 } }, undefined)).toBe(true);
  });

  it('counts for dice only with the rolled numbers', () => {
    const suggested = { rolls: [4, 9], assign: { might: 9, wits: 4 } };

    expect(suggestionApplies(roll, suggested, undefined)).toBe(false);
    expect(suggestionApplies(roll, suggested, { rolls: [5, 9], assign: {} })).toBe(false);
    expect(suggestionApplies(roll, suggested, { rolls: [9, 4], assign: {} })).toBe(true);
  });
});

describe('suggestionAction', () => {
  const character: CharacterDraft = { systemId: 'demo', values: {}, choices: {}, entries: [] };

  it('writes the values of points like the player', () => {
    expect(suggestionAction('create#points', budget, { spend: { might: 2 } }, character)).toEqual({
      type: 'choose',
      key: 'create#points',
      selection: { spend: { might: 2 } },
      values: { might: 10, wits: 8 },
    });
  });
});

describe('scoreEquation', () => {
  const gains = [{ key: 'a#bonus', origin: 'Sage', amount: 2 }];

  it('adds up when base and bonuses are the total', () => {
    expect(scoreEquation(15, gains, 17).addsUp).toBe(true);
  });

  it.each([
    ['the plugin counts more', 15, 18],
    ['there is no base', undefined, 2],
  ])('does not add up when %s', (_, base, total) => {
    expect(scoreEquation(base, gains, total).addsUp).toBe(false);
  });
});

const bonus: OpenChoice = {
  key: 'demo:origin:sage#bonus',
  choice: { id: 'bonus', type: 'assign', targets: ['might', 'wits'], patterns: [[2, 1]] },
};

describe('bonusesByBase', () => {
  const base: OpenChoice = { key: 'create#points', choice: budget };

  it('puts a bonus on the tiles of the base choice of the step', () => {
    expect(bonusesByBase([base, bonus], () => true).get('create#points')).toEqual([bonus]);
  });

  it('leaves a bonus alone without a base choice or without tiles', () => {
    expect(bonusesByBase([bonus], () => true).size).toBe(0);
    expect(bonusesByBase([base, bonus], () => false).size).toBe(0);
  });

  it('leaves a bonus on other values alone', () => {
    const other: OpenChoice = {
      key: 'demo:origin:sage#other',
      choice: { id: 'other', type: 'assign', targets: ['luck'], patterns: [[1]] },
    };

    expect(bonusesByBase([base, other], () => true).get('create#points')).toEqual([]);
  });
});

describe('offersBonus', () => {
  const character: CharacterDraft = { systemId: 'demo', level: 1, values: {}, choices: {}, entries: [] };
  const entry = (level: number): Entry => ({
    id: 'demo:origin:sage',
    type: 'origin',
    name: { en: 'Sage' },
    choices: [{ ...bonus.choice, level }],
  });

  it('finds a bonus that is open at the level of the character', () => {
    expect(offersBonus(entry(1), character, ['might', 'wits'], () => null)).toBe(true);
    expect(offersBonus(entry(2), character, ['might', 'wits'], () => null)).toBe(false);
    expect(offersBonus(entry(1), character, ['might'], () => null)).toBe(false);
  });
});
