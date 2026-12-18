import { describe, expect, it } from 'vitest';

import type { Entry } from '@dm-tool/system-api';

import {
  reduceWithEntries,
  type WorkflowDraftAction,
  workflowDraftReducer,
  type WorkflowDraftState,
} from './workflow-draft';

const start: WorkflowDraftState = {
  stepId: 'class',
  name: '',
  character: { systemId: 'demo', values: { edge: 1 }, choices: {}, entries: [] },
  startValues: { edge: 1 },
};
const run = (...actions: WorkflowDraftAction[]) => actions.reduce(workflowDraftReducer, start);

describe('workflowDraftReducer', () => {
  it('drops the choices of a replaced entry and keeps the others', () => {
    const { character } = run(
      { type: 'selectEntry', entryId: 'demo:class:fighter', replaces: [] },
      { type: 'choose', key: 'demo:class:fighter#skills', selection: { entries: ['demo:skill:athletics'] } },
      { type: 'choose', key: 'demo:background:soldier#tool', selection: { options: ['dice'] } },
      { type: 'selectEntry', entryId: 'demo:class:wizard', replaces: ['demo:class:fighter'] },
    );

    expect(character.entries).toEqual([{ id: 'demo:class:wizard' }]);
    expect(Object.keys(character.choices)).toEqual(['demo:background:soldier#tool']);
  });

  it('keeps everything when the same entry is chosen again', () => {
    const chosen = run({ type: 'selectEntry', entryId: 'demo:class:fighter', replaces: [] });

    expect(
      workflowDraftReducer(chosen, {
        type: 'selectEntry',
        entryId: 'demo:class:fighter',
        replaces: ['demo:class:fighter'],
      }),
    ).toBe(chosen);
  });

  it('resets the values a removed entry wrote', () => {
    const { character } = run(
      { type: 'toggleEntry', entryId: 'demo:metatype:elf' },
      { type: 'choose', key: 'demo:metatype:elf#points', selection: { spend: { edge: 3 } }, values: { edge: 4 } },
      {
        type: 'choose',
        key: 'demo:metatype:elf#luck',
        selection: { rolls: [5], assign: { luck: 5 } },
        values: { luck: 5 },
      },
      { type: 'toggleEntry', entryId: 'demo:metatype:elf' },
    );

    expect(character.values).toEqual({ edge: 1 });
    expect(character.choices).toEqual({});
  });

  it('takes back a value that is no longer assigned', () => {
    const { character } = run(
      { type: 'choose', key: 'a#rolls', selection: { rolls: [9, 7], assign: { str: 9 } }, values: { str: 9 } },
      { type: 'choose', key: 'a#rolls', selection: { rolls: [9, 7], assign: { dex: 9 } }, values: { dex: 9 } },
    );

    expect(character.values).toEqual({ edge: 1, dex: 9 });
  });

  it('equips and unequips an entry', () => {
    const equipped = run(
      { type: 'toggleEntry', entryId: 'demo:armor:mail' },
      { type: 'toggleEquipped', entryId: 'demo:armor:mail' },
    );
    expect(equipped.character.entries).toEqual([{ id: 'demo:armor:mail', as: 'equipped' }]);

    const unequipped = workflowDraftReducer(equipped, { type: 'toggleEquipped', entryId: 'demo:armor:mail' });
    expect(unequipped.character.entries).toEqual([{ id: 'demo:armor:mail' }]);
  });

  it('clears a value and a choice', () => {
    const { character } = run(
      { type: 'setValues', values: { str: 12, edge: null } },
      { type: 'choose', key: 'a#b', selection: { options: ['x'] } },
      { type: 'choose', key: 'a#b', selection: null },
    );

    expect(character.values).toEqual({ str: 12 });
    expect(character.choices).toEqual({});
  });

  it('drops the named choices with the values they wrote', () => {
    const { character } = run(
      { type: 'choose', key: 'create#method', selection: { options: ['roll'] } },
      {
        type: 'choose',
        key: 'create#rolls',
        selection: { rolls: [5], assign: { edge: 5, luck: 5 } },
        values: { edge: 5, luck: 5 },
      },
      { type: 'choose', key: 'create#method', selection: { options: ['array'] }, drops: ['create#rolls'] },
    );

    expect(character.choices).toEqual({ 'create#method': { options: ['array'] } });
    expect(character.values).toEqual({ edge: 1 });
  });

  it('writes and clears a detail and keeps the other data', () => {
    const state = { ...start, character: { ...start.character, data: { notes: 'kept' } } };
    const written = workflowDraftReducer(state, { type: 'setDetail', field: 'appearance', text: 'Tall' });
    expect(written.character.data).toEqual({ notes: 'kept', details: { appearance: 'Tall' } });

    const cleared = workflowDraftReducer(written, { type: 'setDetail', field: 'appearance', text: '' });
    expect(cleared.character.data).toEqual({ notes: 'kept', details: {} });
  });
});

describe('reduceWithEntries', () => {
  const entry = (id: string, rest: Partial<Entry> = {}): Entry => ({ id, type: 'feat', name: { en: id }, ...rest });
  const entries = [
    entry('demo:background:keeper', { grants: [{ type: 'entry', entry: 'demo:feat:lucky' }] }),
    entry('demo:species:elf', {
      choices: [{ id: 'talent', type: 'pick', count: 1, from: { types: ['feat'] } }],
    }),
    entry('demo:feat:lucky'),
    entry('demo:feat:tough'),
  ];
  const find = (id: string) => entries.find((candidate) => candidate.id === id) ?? null;
  const chosen: WorkflowDraftState = {
    ...start,
    character: {
      ...start.character,
      entries: [{ id: 'demo:background:keeper' }, { id: 'demo:species:elf' }],
      choices: {
        'demo:species:elf#talent': { entries: ['demo:feat:tough'] },
        'demo:feat:lucky#charm': { options: ['coin'] },
        'demo:feat:tough#armor': { options: ['leather'] },
        'demo:feat:unknown#x': { options: ['kept'] },
      },
    },
  };

  it('drops the choices of entries that left with the replaced one', () => {
    const { character } = reduceWithEntries(
      chosen,
      { type: 'selectEntry', entryId: 'demo:background:sailor', replaces: ['demo:background:keeper'] },
      find,
    );

    expect(Object.keys(character.choices)).toEqual([
      'demo:species:elf#talent',
      'demo:feat:tough#armor',
      'demo:feat:unknown#x',
    ]);
  });

  it('drops the choices of a feat that is picked no more', () => {
    const { character } = reduceWithEntries(
      chosen,
      { type: 'choose', key: 'demo:species:elf#talent', selection: { entries: ['demo:feat:lucky'] } },
      find,
    );

    expect(Object.keys(character.choices).sort()).toEqual([
      'demo:feat:lucky#charm',
      'demo:feat:unknown#x',
      'demo:species:elf#talent',
    ]);
  });
});
