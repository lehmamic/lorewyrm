import { describe, expect, it } from 'vitest';

import type { CharacterDraft, ChoiceOption, Entry } from '@lorewyrm/plugin-api';

import { traceEntries } from '../rule-engine/character-entries';
import { packFind } from '../rule-engine/pack-find';
import { reduceChange } from './change-draft';
import type { PickMember } from './chosen-lists';

const calling = { id: 'x:calling:one', type: 'calling', name: { en: 'One' } };
const step = { id: 'drills', kind: 'choices' as const, label: { en: 'Drills' } };
const opening = (id: string) => ({
  id,
  grants: [{ type: 'choice' as const, choice: { id: `${id}-lesson`, type: 'pick' as const, count: 1 } }],
});
const options = [{ id: 'a' }, { id: 'b' }, opening('teach'), opening('train')];
const member = (id: string): PickMember => ({
  key: `x:calling:one#${id}`,
  step,
  choice: { id, type: 'pick', count: 1, options },
});
const calls = member('calls');
const spare = member('spare');
const former = { [calls.key]: { options: ['a'] }, [spare.key]: { options: ['b'] } };
const character: CharacterDraft = { systemId: 'x', values: {}, entries: [{ id: 'x:calling:one' }], choices: former };
const pick = (choices: CharacterDraft['choices'], picked: string[], members = [calls, spare]) =>
  reduceChange(
    { stepId: step.id, name: '', character: { ...character, choices }, startValues: {} },
    { action: { type: 'choose', key: members[0]!.key, selection: { options: picked } }, members },
    { choices: former, traced: [] },
    packFind((id) => (id === calling.id ? calling : null), {}),
  ).character.choices;

describe('A change of a joined list', () => {
  it('keeps the new follow-up answer of one choice when another one of the list changes', () => {
    const answered = { ...pick(former, ['teach', 'b']), 'x:calling:one#teach-lesson': { options: ['x'] } };

    expect(pick(answered, ['teach', 'train'])).toEqual({
      [calls.key]: { options: ['teach'] },
      [spare.key]: { options: ['train'] },
      'x:calling:one#teach-lesson': { options: ['x'] },
    });
    expect(pick(answered, ['a', 'b'])).toEqual(former);
  });

  it('puts picks only into the choices that are still open', () => {
    expect(pick({ [spare.key]: { options: ['b'] } }, ['a'], [spare])).toEqual({ [spare.key]: { options: ['a'] } });
  });
});

const entry = (id: string, rules: Partial<Entry> = {}): Entry => ({ id, type: 'feature', name: { en: id }, ...rules });
const grant = (id: string, entryId: string): ChoiceOption => ({ id, grants: [{ type: 'entry', entry: entryId }] });
const owned = (id: string) => ({ id, type: 'pick' as const, count: 1 });
const knacks: PickMember = {
  key: 'x:calling:two#knacks',
  step,
  choice: {
    id: 'knacks',
    type: 'pick',
    count: 2,
    options: [grant('a', 'x:feature:bell'), grant('b', 'x:feature:guild'), { id: 'c' }],
  },
};
const trade: PickMember = { key: 'x:calling:two#trade', step, choice: owned('trade') };
const lessonKey = 'x:feature:bell#lesson';
const noteKey = 'x:feature:song#note';
const talentKey = 'x:feature:other#talent';
const entries = [
  entry('x:calling:two', { choices: [knacks.choice, trade.choice] }),
  entry('x:feature:bell', { choices: [owned('lesson')] }),
  entry('x:feature:guild', { grants: [{ type: 'entry', entry: 'x:feature:bell' }] }),
  entry('x:feature:song', { choices: [owned('note')] }),
  entry('x:feature:other', { choices: [owned('talent')] }),
];
const findEntry = packFind((id: string) => entries.find((one) => one.id === id) ?? null, {});

function changing(choices: CharacterDraft['choices']) {
  const made: CharacterDraft = { ...character, entries: [{ id: 'x:calling:two' }], choices };
  let state = { stepId: step.id, name: '', character: made, startValues: {} };
  return (key: string, selection: { options?: string[]; entries?: string[] } | null, members?: PickMember[]) => {
    const action = { action: { type: 'choose' as const, key, selection }, members };
    state = reduceChange(state, action, { choices, traced: traceEntries(made, findEntry) }, findEntry);
    return state.character.choices;
  };
}

describe('An entry that comes back into the draft', () => {
  const answers = { [lessonKey]: { entries: ['x:feature:song'] }, [noteKey]: { options: ['n'] } };

  it('has its former answers again when another option brings it, with those of the entries they pick', () => {
    const choose = changing({ [knacks.key]: { options: ['a', 'c'] }, ...answers });

    expect(choose(knacks.key, { options: ['c'] }, [knacks])).toEqual({ [knacks.key]: { options: ['c'] } });
    expect(choose(knacks.key, { options: ['c', 'b'] }, [knacks])).toEqual({
      [knacks.key]: { options: ['c', 'b'] },
      ...answers,
    });
  });

  it('has them again when its option is picked again, also over a further entry', () => {
    const former = { [knacks.key]: { options: ['b'] }, ...answers };
    const choose = changing(former);

    expect(choose(knacks.key, { options: ['c'] }, [knacks])).toEqual({ [knacks.key]: { options: ['c'] } });
    expect(choose(knacks.key, { options: ['b'] }, [knacks])).toEqual(former);
  });

  it('has them again when a follow-up picks it', () => {
    const choose = changing({ [trade.key]: { entries: ['x:feature:bell'] }, ...answers });

    expect(choose(trade.key, { entries: ['x:feature:other'] }, [trade])).toEqual({
      [trade.key]: { entries: ['x:feature:other'] },
    });
    expect(choose(talentKey, { entries: ['x:feature:bell'] })).toEqual({
      [trade.key]: { entries: ['x:feature:other'] },
      [talentKey]: { entries: ['x:feature:bell'] },
      ...answers,
    });
  });

  it('leaves an answer cleared when its entry never left', () => {
    const choose = changing({ [knacks.key]: { options: ['a', 'c'] }, ...answers });
    choose(lessonKey, null);

    expect(choose(knacks.key, { options: ['a', 'b'] }, [knacks])).toEqual({ [knacks.key]: { options: ['a', 'b'] } });
  });
});
