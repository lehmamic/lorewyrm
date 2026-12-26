import { describe, expect, it } from 'vitest';

import type { CharacterDraft, SheetRest } from '@lorewyrm/plugin-api';

import { amountOf, chosenLists, chosenPicks, listsOfFeature } from './chosen-lists';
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

const lists = chosenLists(offered, character, [short, long]);
const list = (id: string) => lists.find((candidate) => candidate.id === id)!;

describe('The chosen lists of a character', () => {
  it('joins choices of one list and changes only the ones already made', () => {
    expect(list('list:calls').members.map(({ choice }) => choice.id)).toEqual(['calls', 'spare']);
    expect(list('list:calls').changing.map(({ choice }) => choice.id)).toEqual(['calls']);
    expect(list('list:calls').featureId).toBe('x:feature:bells');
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

  it('shows what was chosen in all choices of a list', () => {
    expect(chosenPicks(list('list:calls'), character.choices).options.map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('keeps a list without a feature alone', () => {
    expect(listsOfFeature(lists, list('create#word'))).toEqual([list('create#word')]);
    expect(listsOfFeature(lists, list('list:calls'))).toEqual([list('list:calls')]);
  });
});
