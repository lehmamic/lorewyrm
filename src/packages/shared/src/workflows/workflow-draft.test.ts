import { describe, expect, it } from 'vitest';

import { type WorkflowDraftAction, workflowDraftReducer, type WorkflowDraftState } from './workflow-draft';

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
});
