import { describe, expect, it } from 'vitest';

import type { CharacterDraft, SheetRest } from '@lorewyrm/plugin-api';

import {
  amountOf,
  type ChosenList,
  chosenLists,
  chosenPicks,
  listAtRest,
  listsOfFeature,
  offeredRows,
  settledBy,
  sharedOccasions,
  sharersOf,
  withSharers,
} from './chosen-lists';
import type { OfferedChoice } from './offered-choices';

const step = { id: 'drills', kind: 'choices' as const, label: { en: 'Drills' } };
const short: SheetRest = { id: 'short', label: { en: 'Short rest' }, recharge: ['short'] };
const long: SheetRest = { id: 'long', label: { en: 'Long rest' }, recharge: ['short', 'long'] };
const options = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
const changes = [{ at: 'long' }, { at: 'short', count: 1 }];

const offered: OfferedChoice[] = [
  {
    key: 'x:calling:one#calls',
    step,
    choice: { id: 'calls', type: 'pick', count: 2, list: 'calls', options, changes, feature: 'x:feature:bells' },
  },
  {
    key: 'x:calling:one#spare',
    step,
    choice: { id: 'spare', type: 'pick', count: 1, list: 'calls', options, changes },
  },
  {
    key: 'x:calling:one#oath',
    step,
    choice: {
      id: 'oath',
      type: 'pick',
      count: 1,
      feature: 'x:feature:oath',
      changeAt: ['long', 'level-up'],
      options: [{ id: 'teach', grants: [{ type: 'choice', choice: { id: 'lesson', type: 'pick', count: 1 } }] }],
    },
  },
  { key: 'x:calling:one#lesson', step, choice: { id: 'lesson', type: 'pick', count: 1, options } },
  {
    key: 'x:calling:one#trade',
    step,
    choice: { id: 'trade', type: 'pick', count: 1, changes: [{ at: 'level-up' }], options },
  },
  { key: 'create#word', step, choice: { id: 'word', type: 'pick', count: 1, changeAt: ['short'], options } },
];

const character: CharacterDraft = {
  systemId: 'x',
  values: {},
  entries: [],
  choices: {
    'x:calling:one#calls': { options: ['a', 'b'] },
    'x:calling:one#oath': { options: ['teach'] },
    'x:calling:one#lesson': { options: ['a'] },
    'x:calling:one#trade': { options: ['c'] },
  },
};

const nothingReplaced = () => null;
const lists = chosenLists(offered, character, [short, long], nothingReplaced);
const list = (id: string) => lists.find((candidate) => candidate.id === id)!;

describe('The chosen lists of a character', () => {
  it('joins the made choices of one list', () => {
    const choices = { ...character.choices, 'x:calling:one#spare': { options: ['c'] } };
    const [joined] = chosenLists(offered, { ...character, choices }, [short, long], nothingReplaced);

    expect(joined).toMatchObject({ id: 'list:calls', isGap: false, featureId: 'x:feature:bells' });
    expect(joined!.members.map(({ choice }) => choice.id)).toEqual(['calls', 'spare']);
    expect(joined!.changing.map(({ choice }) => choice.id)).toEqual(['calls', 'spare']);
  });

  it('keeps a required choice left empty apart from the ones of its list that change at a rest', () => {
    const [made, gap] = lists;

    expect(made).toMatchObject({ isGap: false, featureId: 'x:feature:bells' });
    expect(made!.members.map(({ choice }) => choice.id)).toEqual(['calls']);
    expect(listAtRest(made!, short).changing.map(({ choice }) => choice.id)).toEqual(['calls']);
    expect(gap).toMatchObject({ isGap: true, featureId: 'x:feature:bells', occasions: [] });
    expect(gap!.changing.map(({ choice }) => choice.id)).toEqual(['spare']);
    expect(gap!.id).not.toBe(made!.id);
    expect(listsOfFeature(lists, made!)).toEqual([made]);
    expect(listsOfFeature(lists, gap!)).toEqual([gap]);
  });

  it('puts a follow-up under the feature of the picked opener', () => {
    const opener = (id: string): OfferedChoice => ({
      key: `x:calling:one#${id}`,
      step,
      choice: {
        id,
        type: 'pick',
        count: 1,
        feature: `x:feature:${id}`,
        options: [{ id: 'yes', grants: [{ type: 'choice', choice: { id: 'lesson', type: 'pick', count: 1 } }] }],
      },
    });
    const lesson: OfferedChoice = {
      key: 'x:calling:one#lesson',
      step,
      choice: { id: 'lesson', type: 'pick', count: 1 },
    };
    const choices = { 'x:calling:one#second': { options: ['yes'] } };
    const found = chosenLists(
      [opener('first'), opener('second'), lesson],
      { ...character, choices },
      [],
      nothingReplaced,
    );

    expect(found.find(({ id }) => id === lesson.key)?.featureId).toBe('x:feature:second');
  });

  it('puts a follow-up under the feature of its opener', () => {
    expect(list('x:calling:one#lesson')).toMatchObject({ featureId: 'x:feature:oath', changing: [] });
  });

  it('takes the owner of the key as the feature, and none for a choice of a workflow', () => {
    expect(list('x:calling:one#trade').featureId).toBe('x:calling:one');
    expect(list('create#word').featureId).toBeNull();
  });

  it('knows no change at a level-up', () => {
    expect(list('x:calling:one#trade').occasions).toEqual([]);
    expect(list('x:calling:one#oath').occasions.map(({ rest }) => rest.id)).toEqual(['long']);
  });

  it('takes the amount of the rest, or of the most generous one', () => {
    expect(amountOf(list('list:calls'), short)).toBe(1);
    expect(amountOf(list('list:calls'), long)).toBeNull();
    expect(amountOf(list('list:calls'), null)).toBeNull();
  });

  it('takes the most generous amount of all choices of a list, whatever their order', () => {
    const joined = (counts: (number | undefined)[]) => {
      const members = counts.map((count, index): OfferedChoice => ({
        key: `x:calling:one#c${index}`,
        step,
        choice: { id: `c${index}`, type: 'pick', count: 1, list: 'joined', options, changes: [{ at: 'long', count }] },
      }));
      const choices = Object.fromEntries(members.map(({ key }) => [key, { options: ['a'] }]));
      return chosenLists(members, { ...character, choices }, [short, long], nothingReplaced)[0]!;
    };

    expect(amountOf(joined([1, 2]), long)).toBe(2);
    expect(amountOf(joined([2, 1]), long)).toBe(2);
    expect(amountOf(joined([1, undefined]), long)).toBeNull();
  });

  it('joins only choices with the same offer and keeps the others apart', () => {
    const member = (id: string, ids: string[]): OfferedChoice => ({
      key: `x:calling:one#${id}`,
      step,
      choice: { id, type: 'pick', count: 1, list: 'same', options: ids.map((option) => ({ id: option })) },
    });
    const found = chosenLists(
      [member('one', ['a', 'b']), member('two', ['c']), member('three', ['b', 'a'])],
      character,
      [short, long],
      nothingReplaced,
    );

    expect(found.map(({ members }) => members.map(({ choice }) => choice.id))).toEqual([['one', 'three'], ['two']]);
    expect(new Set(found.map(({ id }) => id)).size).toBe(2);
  });

  it('finds the feature of a step choice by the current id of a replaced entry', () => {
    const renamed: OfferedChoice = {
      key: 'create#home',
      step,
      choice: { id: 'home', type: 'pick', count: 1, options, feature: 'x:feature:old' },
    };
    const current = { id: 'x:feature:new', type: 'feature', name: { en: 'New' } };
    const find = (id: string) => (id === 'x:feature:old' ? current : null);

    expect(chosenLists([renamed], character, [short, long], find)[0]!.featureId).toBe('x:feature:new');
  });

  it('shows what was chosen in all choices of a list', () => {
    expect(chosenPicks(list('list:calls'), character.choices).options.map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('keeps with every chosen entry the choice that holds it', () => {
    const choices = {
      'x:calling:one#calls': { entries: ['x:tool:rope'] },
      'x:calling:one#spare': { entries: ['x:tool:rope'] },
    };
    const members = offered.slice(0, 2);

    expect(chosenPicks({ members }, choices).entries).toEqual([
      { id: 'x:tool:rope', key: 'x:calling:one#calls' },
      { id: 'x:tool:rope', key: 'x:calling:one#spare' },
    ]);
  });

  it('keeps a list without a feature alone', () => {
    expect(listsOfFeature(lists, list('create#word'))).toEqual([list('create#word')]);
    expect(listsOfFeature(lists, list('list:calls'))).toEqual([list('list:calls')]);
  });
});

describe('Lists with the same name and other offers', () => {
  type Knot = { id: string; offers: string; count?: number; feature?: string; list?: string; at?: string };
  const listsOf = (knots: Knot[], made: string[] = knots.map(({ id }) => id)) => {
    const members = knots.map(({ id, offers, count, feature, list = 'knots', at = 'long' }): OfferedChoice => ({
      key: `x:calling:one#${id}`,
      step,
      choice: {
        id,
        type: 'pick',
        count: 1,
        list: list || undefined,
        feature,
        options: [{ id: offers }],
        changes: [{ at, count }],
      },
    }));
    const choices = Object.fromEntries(made.map((id) => [`x:calling:one#${id}`, { options: ['a'] }]));
    return chosenLists(members, { ...character, choices }, [short, long], nothingReplaced);
  };
  const namesOf = (found: readonly ChosenList[]) => found.map(({ members }) => members[0]!.choice.id);
  const small = { id: 'small', offers: 'a', count: 1, feature: 'x:feature:hands' };
  const great = { id: 'great', offers: 'b', count: 1, feature: 'x:feature:arms' };
  const rope = { id: 'rope', offers: 'a', list: '', feature: 'x:feature:arms' };

  it('come with the ones that are changed', () => {
    const all = listsOf([rope, small, great]);
    const [, smalls, greats] = all;

    expect(all.map(({ list }) => list)).toEqual([null, 'knots', 'knots']);
    expect(withSharers([greats!], all)).toEqual([greats, smalls]);
    expect(sharersOf(all, greats!)).toEqual([smalls, greats]);
  });

  it('leave everything else as it is', () => {
    const all = listsOf([rope, small, great]);
    const alone = [all[0]!];
    const both = [all[1]!, all[2]!];

    expect(withSharers(alone, all)).toBe(alone);
    expect(withSharers(both, all)).toBe(both);
  });

  it('share nothing with a gap', () => {
    const all = listsOf([small, great], ['small']);
    const [smalls, gap] = all;

    expect(gap!.isGap).toBe(true);
    expect(withSharers([smalls!], all)).toEqual([smalls]);
    expect(withSharers([gap!], all)).toEqual([gap]);
  });

  it('have the most generous amount of all of them at each rest', () => {
    const amounts = (...knots: Knot[]) => sharedOccasions(listsOf(knots)).map(({ rest, count }) => [rest.id, count]);

    expect(amounts(small, { ...great, count: 2 })).toEqual([['long', 2]]);
    expect(amounts(small, { ...great, count: undefined })).toEqual([['long', null]]);
    expect(amounts(small, { ...great, at: 'short', count: 3 })).toEqual([
      ['long', 1],
      ['short', 3],
    ]);
  });

  it('stand in one row after a rest, whatever their features and their order', () => {
    const rows = (...knots: Knot[]) => offeredRows(listsOf(knots)).map(({ lists: found }) => namesOf(found));

    expect(rows(small, rope, great)).toEqual([['small', 'great'], ['rope']]);
    expect(rows(rope, great, small)).toEqual([['rope', 'great', 'small']]);
    expect(rows(rope, small, great)).toEqual([['rope'], ['small', 'great']]);
    expect(rows({ ...small, feature: undefined }, great)).toEqual([['small', 'great']]);
    expect(rows(small, { ...great, list: 'others' })).toEqual([['small'], ['great']]);
  });

  it('are not offered again after a rest when another choice of the list comes or goes', () => {
    const own = { ...great, feature: 'x:feature:own' };
    const settled = settledBy(offeredRows(listsOf([small]))[0]!);

    expect(offeredRows(listsOf([own, small]), settled)).toEqual([]);
    expect(offeredRows(listsOf([own, rope]), settled).map(({ lists: found }) => namesOf(found))).toEqual([['rope']]);
  });
});
