import { describe, expect, it } from 'vitest';

import type { ChoiceState } from '@lorewyrm/plugin-api';

import { textPart } from '../links/text-part';
import { optionView, withoutOwned } from './option-view';

const state: ChoiceState = {
  options: {
    axe: { description: 'From the state', group: { order: 1, label: 'Heavy' }, confirm: { title: 'Sure?' } },
  },
  limits: [
    { options: ['axe', 'bow'], max: 1, reason: 'One weapon only.' },
    { options: ['rope'], max: 0, reason: 'Not for you.' },
  ],
};

const view = (id: string, picked: string[], replaces?: string[]) => optionView({ id }, { state, picked, replaces });

describe('optionView', () => {
  it('locks what would exceed a limit and unlocks it after removing', () => {
    expect(view('axe', ['bow']).lockedReason).toBe('One weapon only.');
    expect(view('axe', []).lockedReason).toBeUndefined();
    expect(view('rope', []).lockedReason).toBe('Not for you.');
  });

  it('does not lock a choice of one against its own change', () => {
    expect(view('axe', ['bow'], ['bow']).lockedReason).toBeUndefined();
    expect(view('axe', ['bow', 'bow'], ['bow']).lockedReason).toBeUndefined();
  });

  it('counts an id as often as it is picked', () => {
    expect(view('axe', ['bow', 'bow'], []).lockedReason).toBe('One weapon only.');
  });

  it('never locks or asks again for a picked option, also over the limit', () => {
    expect(view('axe', ['axe', 'bow'])).toMatchObject({ lockedReason: undefined, confirm: undefined });
    expect(view('axe', []).confirm).toEqual({ title: 'Sure?' });
  });

  it('takes the text and group of the state over the given ones', () => {
    const given = { description: [textPart('Given')], group: { order: 0, label: 'Given' } };

    expect(optionView({ id: 'axe', ...given }, { state, picked: [] })).toMatchObject({
      description: [textPart('From the state')],
      group: { order: 1, label: 'Heavy' },
    });
    expect(optionView({ id: 'bow', ...given }, { state, picked: [] })).toMatchObject(given);
  });

  it('lets the state clear the given text', () => {
    const cleared: ChoiceState = {
      options: { axe: { description: '' }, bow: { group: { order: 1, label: 'Light' } } },
    };
    const textOf = (id: string) =>
      optionView({ id, description: [textPart('Given')] }, { state: cleared, picked: [] }).description;

    expect(textOf('axe')).toBeUndefined();
    expect(textOf('bow')).toEqual([textPart('Given')]);
  });

  it('leaves out what is owned unless it is picked', () => {
    const options = [{ id: 'axe' }, { id: 'bow' }, { id: 'rope' }];

    expect(withoutOwned(options, [{ id: 'axe' }, { id: 'bow' }], ['bow'])).toEqual([{ id: 'bow' }, { id: 'rope' }]);
  });
});

describe('optionView with kept picks', () => {
  const sparing: ChoiceState = { limits: [{ options: ['heron', 'eel'], max: 0, sparesKept: true, reason: 'Rare.' }] };
  const lockOf = (id: string, picked: string[], kept?: string[]) =>
    optionView({ id }, { state: sparing, picked, kept }).lockedReason;

  it('allows a kept option again after it was removed and locks another one', () => {
    expect(lockOf('heron', [], ['heron'])).toBeUndefined();
    expect(lockOf('eel', ['heron'], ['heron'])).toBe('Rare.');
    expect(lockOf('eel', [], ['heron'])).toBe('Rare.');
  });

  it('locks everything without kept picks, and a second copy of a kept one', () => {
    expect(lockOf('heron', [])).toBe('Rare.');
    expect(optionView({ id: 'heron' }, { state: sparing, picked: [], kept: [] }).lockedReason).toBe('Rare.');
  });

  it('does not spare a limit without the flag', () => {
    const strict: ChoiceState = { limits: [{ options: ['heron'], max: 0, reason: 'Never.' }] };

    expect(optionView({ id: 'heron' }, { state: strict, picked: [], kept: ['heron'] }).lockedReason).toBe('Never.');
  });
});
