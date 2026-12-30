import { describe, expect, it } from 'vitest';

import type { CharacterDraft, Entry, TracedEntry } from '@lorewyrm/plugin-api';

import { traceEntries } from '../rule-engine/character-entries';
import { packFind } from '../rule-engine/pack-find';
import type { PickMember } from './chosen-lists';
import {
  changesBetween,
  followUpsOf,
  joinedPick,
  joinedPicks,
  newPicksBudget,
  restoredFollowUps,
  reversedChanges,
  type ShownList,
  shownLists,
  splitChoose,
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
const listKeys = [calls.key, spare.key];
const former = { [calls.key]: { options: ['a', 'b'] }, [spare.key]: { options: ['c'] } };

describe('A list of several choices', () => {
  it('is one pick with the summed number', () => {
    expect(joinedPick([calls, spare]).count).toEqual({ min: 2, max: 3 });
    expect(joinedPick([calls])).toBe(calls.choice);
    expect(joinedPicks([calls, spare], former)).toEqual(['a', 'b', 'c']);
  });

  it('is named after every level of its entry, and after the first entry otherwise', () => {
    const named = (key: string, en: string, de: string): PickMember => ({
      ...calls,
      key,
      choice: { ...calls.choice, label: { en, de } },
    });
    const first = named('x:c:one#calls', 'Calls, level 1', 'Rufe, Stufe 1');
    const second = named('x:c:one#more', 'Calls, level 2', 'Rufe, Stufe 2');
    const other = named('x:c:two#calls', 'Other Calls', 'Andere Rufe');

    expect(joinedPick([first, second]).label).toEqual({
      en: 'Calls, level 1, Calls, level 2',
      de: 'Rufe, Stufe 1, Rufe, Stufe 2',
    });
    expect(joinedPick([first, other]).label).toEqual(first.choice.label);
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

describe('A list with an option that is picked again', () => {
  const twice = { [calls.key]: { options: ['a', 'b'] }, [spare.key]: { options: ['a'] } };

  it('leaves one pick in its choice when the other one goes', () => {
    expect(splitPicks([calls, spare], twice, twice, ['a', 'b'])).toEqual([
      { key: calls.key, selection: { options: ['a', 'b'] } },
      { key: spare.key, selection: null },
    ]);
  });

  it('takes the pick out of the list that the player unchecked it in', () => {
    const removed = { index: 0, choice: calls.choice };
    const action = { type: 'choose' as const, key: calls.key, selection: { options: ['b', 'a'] }, removed };

    expect(splitChoose(action, [calls, spare], twice, twice).map(({ selection }) => selection)).toEqual([
      { options: ['b'] },
      { options: ['a'] },
    ]);
  });

  it('puts a further pick on the free place', () => {
    expect(splitPicks([calls, spare], former, former, ['a', 'b', 'c', 'c'])).toEqual([
      { key: calls.key, selection: { options: ['a', 'b'] } },
      { key: spare.key, selection: { options: ['c', 'c'] } },
    ]);
    expect(splitPicks([calls, spare], { [calls.key]: { options: ['a'] } }, {}, ['a', 'a'])[0]).toEqual({
      key: calls.key,
      selection: { options: ['a', 'a'] },
    });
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
const made = (choices: CharacterDraft['choices'], traced: TracedEntry[] = []) => ({ choices, traced });
const silent = { [oath.key]: { options: ['silence'] } };

describe('Follow-ups', () => {
  it('shows the one of a newly picked option only', () => {
    expect(followUpsOf([oath], [oath, lesson], made(taught), made(taught))).toEqual([]);
    expect(followUpsOf([oath], [oath, lesson], made(taught), made(silent))).toEqual([
      { open: lesson, opener: oath, pick: 'teach' },
    ]);
  });

  it('shows the choices of a newly picked entry', () => {
    const picker: PickMember = { ...oath, choice: { id: 'oath', type: 'pick', count: 1 } };
    const owned: OfferedChoice = { ...lesson, key: 'x:feature:new#lesson' };
    const choices = { [picker.key]: { entries: ['x:feature:new'] } };

    expect(followUpsOf([picker], [picker, owned], made(choices), made({}))).toEqual([
      { open: owned, opener: picker, pick: 'x:feature:new' },
    ]);
  });

  it('restores what was dropped when the former option is picked again', () => {
    expect(restoredFollowUps([oath], silent, { [oath.key]: { options: ['teach'] } }, taught)).toEqual(taught);
    expect(restoredFollowUps([oath], taught, silent, taught)).toEqual(silent);
  });

  it('leaves an answer cleared that the player cleared', () => {
    const cleared = { [oath.key]: { options: ['teach'] } };
    expect(restoredFollowUps([oath], cleared, cleared, taught)).toEqual(cleared);
  });
});

const craft: OfferedChoice = { ...lesson, key: 'x:feature:craft#lesson' };
const mentor: PickMember = {
  key: 'x:c:one#mentor',
  step,
  choice: {
    id: 'mentor',
    type: 'pick',
    count: 1,
    options: [{ id: 'guild', grants: [{ type: 'entry', entry: 'x:feature:guild' }] }, { id: 'none' }],
  },
};
const entries: Entry[] = [
  { id: 'x:c:one', type: 'c', name: { en: 'One' }, choices: [mentor.choice] },
  {
    id: 'x:feature:guild',
    type: 'feature',
    name: { en: 'Guild' },
    grants: [{ type: 'entry', entry: 'x:feature:craft' }],
  },
  { id: 'x:feature:craft', type: 'feature', name: { en: 'Craft' }, choices: [craft.choice] },
];
const guilded = { [mentor.key]: { options: ['guild'] }, [craft.key]: { options: ['a'] } };
const alone = { [mentor.key]: { options: ['none'] } };

function tracedOf(choices: CharacterDraft['choices'], owned = ['x:c:one']): TracedEntry[] {
  const character = { systemId: 'x', values: {}, entries: owned.map((id) => ({ id })), choices };
  return traceEntries(
    character,
    packFind((id) => entries.find((entry) => entry.id === id) ?? null, {}),
  );
}

describe('Follow-ups of entries that a pick grants', () => {
  const offered = [mentor, craft];

  it('shows a choice of an entry that the picked option grants, also over a further entry', () => {
    expect(followUpsOf([mentor], offered, made(guilded, tracedOf(guilded)), made(alone, tracedOf(alone)))).toEqual([
      { open: craft, opener: mentor, pick: 'guild' },
    ]);
  });

  it('does not show a choice of an entry that the character already had', () => {
    const owned = ['x:c:one', 'x:feature:craft'];

    expect(
      followUpsOf([mentor], offered, made(guilded, tracedOf(guilded, owned)), made(alone, tracedOf(alone, owned))),
    ).toEqual([]);
  });
});

describe('The lists of the dialog', () => {
  const oathList = {
    id: oath.key,
    list: null,
    featureId: null,
    members: [oath],
    changing: [oath],
    isGap: false,
    occasions: [],
  };
  const lessons: PickMember = { ...lesson, choice: { id: 'lesson', type: 'pick', count: 1, options } };
  const lessonList = { ...oathList, id: lesson.key, members: [lessons], changing: [lessons] };
  const shown = (offered: OfferedChoice[], choices: CharacterDraft['choices'], before: CharacterDraft['choices']) =>
    shownLists([oathList, lessonList], offered, made(choices), made(before)).map(({ list, followUps }) => [
      list.id,
      followUps.length,
    ]);

  it('leaves out a list whose choices are closed', () => {
    expect(shown([oath], silent, taught)).toEqual([[oath.key, 0]]);
  });

  it('shows a follow-up that has a list of its own only there', () => {
    expect(shown([oath, lesson], taught, silent)).toEqual([
      [oath.key, 0],
      [lesson.key, 0],
    ]);
  });
});

describe('The new picks that lists share', () => {
  const night = { id: 'night', label: { en: 'Night' }, recharge: [] };
  const shownList = (id: string, list: string | null, count: number | undefined): ShownList => {
    const changes = [{ at: night.id, count }];
    const member: PickMember = { key: id, step, choice: { id, type: 'pick', count: 2, options, changes } };
    const occasions = [{ rest: night, count: count ?? null, feature: null }];
    const chosen = { id, list, featureId: null, members: [member], changing: [member], isGap: false, occasions };
    return { list: chosen, members: [member], followUps: [] };
  };
  const small = shownList('small', 'knots', 1);
  const great = shownList('great', 'knots', 2);
  const rope = shownList('rope', null, 1);
  const shown = [small, great, rope];
  const before = { small: { options: ['a', 'b'] }, great: { options: ['c', 'd'] }, rope: { options: ['a'] } };
  const left = (choices: CharacterDraft['choices'], one: ShownList) =>
    newPicksBudget(shown, one, night, { former: before, choices: { ...before, ...choices } })?.left;

  it('have the most generous amount and name everyone who shares it', () => {
    expect(newPicksBudget(shown, small, night, { former: before, choices: before })).toEqual({
      max: 2,
      left: 2,
      sharers: [small, great],
    });
    expect(newPicksBudget(shown, rope, null, { former: before, choices: before })).toEqual({
      max: 1,
      left: 1,
      sharers: [rope],
    });
  });

  it('are left over from the other fields, never from the own one', () => {
    const choices = { great: { options: ['a', 'd'] } };

    expect(left(choices, small)).toBe(1);
    expect(left(choices, great)).toBe(2);
    expect(left(choices, rope)).toBe(1);
  });

  it('count an option that moves to another field, and never go below zero', () => {
    expect(left({ great: { options: ['a', 'b', 'c'] } }, small)).toBe(0);
    expect(left({ great: { options: ['a', 'b', 'd', 'x'] } }, small)).toBe(0);
    expect(left({ great: { options: ['c'] } }, small)).toBe(2);
  });

  it('have no limit as soon as one of the choices has none', () => {
    const free = shownList('free', 'knots', undefined);

    expect(newPicksBudget([small, free], small, night, { former: before, choices: before })).toBeNull();
  });
});

describe('The difference of a change', () => {
  it('sends null for a removed follow-up and reverses to the former', () => {
    const changes = changesBetween(taught, silent, [oath.key], new Set([oath.key]));

    expect(changes).toEqual([
      { key: oath.key, selection: { options: ['silence'] } },
      { key: lesson.key, selection: null },
    ]);
    expect(reversedChanges(taught, changes, { before: taught, after: silent })).toEqual([
      { key: oath.key, selection: { options: ['teach'] } },
      { key: lesson.key, selection: { options: ['a'] } },
    ]);
    expect(withChanges(taught, changes)).toEqual(silent);
  });

  it('empties a choice of the list instead of removing it', () => {
    expect(changesBetween(former, { [calls.key]: former[calls.key]! }, listKeys, new Set(listKeys))).toEqual([
      { key: spare.key, selection: {} },
    ]);
  });

  it('removes a changeable follow-up that its opener closed', () => {
    expect(changesBetween(taught, silent, [oath.key, lesson.key], new Set([oath.key]))).toEqual([
      { key: oath.key, selection: { options: ['silence'] } },
      { key: lesson.key, selection: null },
    ]);
  });

  it('brings back a former choice that the server removed by itself, and nothing else', () => {
    const before = { ...taught, 'create#home': { options: ['a'] }, 'create#word': { options: ['a'] } };
    const after = { [oath.key]: { options: ['silence'] }, 'create#word': { options: ['b'] } };
    const changes = changesBetween(taught, silent, [oath.key], new Set([oath.key]));

    expect(reversedChanges(before, changes, { before, after })).toEqual([
      { key: oath.key, selection: { options: ['teach'] } },
      { key: lesson.key, selection: { options: ['a'] } },
      { key: 'create#home', selection: { options: ['a'] } },
    ]);
  });

  it('ignores the order of the picks', () => {
    expect(
      changesBetween(former, { ...former, [calls.key]: { options: ['b', 'a'] } }, listKeys, new Set(listKeys)),
    ).toEqual([]);
  });
});
