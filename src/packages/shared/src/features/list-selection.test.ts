import { describe, expect, it } from 'vitest';

import type { PickMember } from './chosen-lists';
import {
  changesBetween,
  followUpsOf,
  joinedPick,
  joinedPicks,
  restoredFollowUps,
  reversedChanges,
  splitPicks,
  withChanges,
} from './list-selection';
import type { OfferedChoice } from './offered-choices';

const step = { id: 'drills', kind: 'choices' as const, label: { en: 'Drills' } };
const options = ['a', 'b', 'c', 'd'].map((id) => ({ id }));

const calls: PickMember = { key: 'x:c:one#calls', step, choice: { id: 'calls', type: 'pick', count: 2, options } };
const spare: PickMember = {
  key: 'x:c:one#spare',
  step,
  choice: { id: 'spare', type: 'pick', count: { min: 0, max: 1 }, options },
};
const former = { [calls.key]: { options: ['a', 'b'] }, [spare.key]: { options: ['c'] } };

describe('A list of several choices', () => {
  it('is one pick with the summed number', () => {
    expect(joinedPick([calls, spare]).count).toEqual({ min: 2, max: 3 });
    expect(joinedPick([calls])).toBe(calls.choice);
    expect(joinedPicks([calls, spare], former)).toEqual(['a', 'b', 'c']);
  });

  it('leaves a pick with its choice and puts a new one on the free place', () => {
    expect(splitPicks([calls, spare], former, former, ['b', 'c', 'd'])).toEqual([
      { key: calls.key, selection: { options: ['b', 'd'] } },
      { key: spare.key, selection: { options: ['c'] } },
    ]);
  });

  it('gives a pick back to the choice that had it', () => {
    const current = { [calls.key]: { options: ['a', 'b'] } };

    expect(splitPicks([calls, spare], current, former, ['a', 'b', 'c'])[1]).toEqual({
      key: spare.key,
      selection: { options: ['c'] },
    });
  });

  it('empties a choice whose last pick was removed', () => {
    expect(splitPicks([calls, spare], former, former, ['a', 'b'])[1]).toEqual({ key: spare.key, selection: null });
  });
});

const lesson: OfferedChoice = {
  key: 'x:c:one#lesson',
  step,
  choice: { id: 'lesson', type: 'pick', count: 1, options },
};
const oath: PickMember = {
  key: 'x:c:one#oath',
  step,
  choice: {
    id: 'oath',
    type: 'pick',
    count: 1,
    options: [{ id: 'teach', grants: [{ type: 'choice', choice: lesson.choice }] }, { id: 'silence' }],
  },
};
const taught = { [oath.key]: { options: ['teach'] }, [lesson.key]: { options: ['a'] } };
const silent = { [oath.key]: { options: ['silence'] } };

describe('Follow-ups', () => {
  it('shows the one of a newly picked option only', () => {
    expect(followUpsOf([oath], [oath, lesson], taught, taught)).toEqual([]);
    expect(followUpsOf([oath], [oath, lesson], taught, silent)).toEqual([
      { open: lesson, opener: oath, pick: 'teach' },
    ]);
  });

  it('shows the choices of a newly picked entry', () => {
    const picker: PickMember = { ...oath, choice: { id: 'oath', type: 'pick', count: 1 } };
    const owned: OfferedChoice = { ...lesson, key: 'x:feature:new#lesson' };
    const choices = { [picker.key]: { entries: ['x:feature:new'] } };

    expect(followUpsOf([picker], [picker, owned], choices, {})).toEqual([
      { open: owned, opener: picker, pick: 'x:feature:new' },
    ]);
  });

  it('restores what was dropped when the former option is picked again', () => {
    expect(restoredFollowUps([oath], { [oath.key]: { options: ['teach'] } }, taught)).toEqual(taught);
    expect(restoredFollowUps([oath], silent, taught)).toEqual(silent);
  });
});

describe('The difference of a change', () => {
  it('sends null for a removed follow-up and reverses to the former', () => {
    const changes = changesBetween(taught, silent, [oath.key]);

    expect(changes).toEqual([
      { key: oath.key, selection: { options: ['silence'] } },
      { key: lesson.key, selection: null },
    ]);
    expect(reversedChanges(taught, changes)).toEqual([
      { key: oath.key, selection: { options: ['teach'] } },
      { key: lesson.key, selection: { options: ['a'] } },
    ]);
    expect(withChanges(taught, changes)).toEqual(silent);
  });

  it('empties a choice of the list instead of removing it', () => {
    expect(changesBetween(former, { [calls.key]: former[calls.key]! }, [calls.key, spare.key])).toEqual([
      { key: spare.key, selection: {} },
    ]);
  });

  it('ignores the order of the picks', () => {
    expect(changesBetween(former, { ...former, [calls.key]: { options: ['b', 'a'] } }, [calls.key])).toEqual([]);
  });
});
