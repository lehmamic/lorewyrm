import { describe, expect, it } from 'vitest';

import type { ChoiceState } from '@lorewyrm/plugin-api';

import { textPart } from '../links/text-part';
import { lockedReasonOf, type OptionContext, optionView, targetView } from './option-view';

const state: ChoiceState = {
  options: {
    axe: { description: 'From the state', group: { order: 1, label: 'Heavy' }, confirm: { title: 'Sure?' } },
  },
  limits: [
    { options: ['axe', 'bow'], max: 1, reason: 'One weapon only.' },
    { options: ['rope'], max: 0, reason: 'Not for you.' },
  ],
};

const locked = (id: string, context: OptionContext) => {
  const found = optionView({ id }, context);
  return { ...found, lockedReason: lockedReasonOf(found.status) };
};
const view = (id: string, picked: string[], replaces?: string[]) => locked(id, { state, picked, replaces });

describe('optionView', () => {
  it('locks what would exceed a limit and unlocks it after removing', () => {
    expect(view('axe', ['bow']).lockedReason).toBe('One weapon only.');
    expect(view('axe', []).lockedReason).toBeUndefined();
    expect(view('rope', []).lockedReason).toBe('Not for you.');
  });

  it('locks a target for numbers by its limits alone, also when the character has it', () => {
    const owned = [{ id: 'rope', label: 'Rope', origin: 'Kit' }];

    expect(lockedReasonOf(targetView('rope', { state: { ...state, owned }, picked: [] }).status)).toBe('Not for you.');
    expect(targetView('rope', { state: { owned }, picked: [] }).status).toEqual({ kind: 'open' });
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

  it('closes what a limit of the plugin allows none of, and keeps every other lock in place', () => {
    expect(view('rope', []).status).toEqual({ kind: 'unavailable', reason: 'Not for you.' });
    expect(view('axe', ['bow']).status).toEqual({ kind: 'limited', reason: 'One weapon only.' });
    const appLimits = [{ options: ['pike'], max: 0, reason: 'No new picks.' }];
    expect(optionView({ id: 'pike' }, { state, picked: [], appLimits }).status).toEqual({
      kind: 'limited',
      reason: 'No new picks.',
    });
  });
});

describe('optionView with what the character has', () => {
  const owned = { id: 'axe', label: 'Axe', origin: 'Hermit' };
  const statusOf = (context: Partial<OptionContext>) =>
    optionView({ id: 'axe' }, { state: undefined, picked: [], ...context });

  it('takes what the plugin says is owned and names the origin', () => {
    expect(statusOf({ state: { owned: [owned] } })).toMatchObject({
      status: { kind: 'taken' },
      owned: { origin: 'Hermit' },
    });
  });

  it('keeps a repeatable option open, with its origin, and lets the limits decide', () => {
    const repeatable = { owned: [{ ...owned, repeatable: true }] };
    expect(statusOf({ state: repeatable })).toMatchObject({ status: { kind: 'open' }, owned: { origin: 'Hermit' } });
    const limits = [{ options: ['axe'], max: 0, reason: 'Not now.' }];
    expect(statusOf({ state: { ...repeatable, limits } }).status).toEqual({ kind: 'limited', reason: 'Not now.' });
  });

  it('shows the text of what is owned on an option without a text of its own', () => {
    const owned = { owned: [{ id: 'axe', label: 'Axe', origin: 'Guild', description: 'Handed out to all.' }] };
    const context = { state: owned, picked: [] };

    expect(optionView({ id: 'axe', description: undefined }, context).description).toEqual([
      textPart('Handed out to all.'),
    ]);
    expect(optionView({ id: 'axe', description: [textPart('Sharp')] }, context).description).toEqual([
      textPart('Sharp'),
    ]);
  });

  it('keeps a picked option open and still names the other source', () => {
    expect(statusOf({ state: { owned: [owned] }, picked: ['axe'] })).toMatchObject({
      status: { kind: 'open' },
      owned: { origin: 'Hermit' },
    });
  });

  it('takes what only the app knows of, unless it can be taken again', () => {
    expect(statusOf({ fixedOwned: [owned] }).status).toEqual({ kind: 'taken' });
    expect(statusOf({ fixedOwned: [owned], canRetake: () => true })).toMatchObject({
      status: { kind: 'open' },
      owned: { origin: 'Hermit' },
    });
    expect(statusOf({ state: { owned: [] }, fixedOwned: [owned] }).owned).toBeUndefined();
  });
});

describe('optionView with kept picks', () => {
  const sparing: ChoiceState = { limits: [{ options: ['heron', 'eel'], max: 0, sparesKept: true, reason: 'Rare.' }] };
  const lockOf = (id: string, picked: string[], kept?: string[]) =>
    lockedReasonOf(optionView({ id }, { state: sparing, picked, kept }).status);

  it('allows a kept option again after it was removed and locks another one', () => {
    expect(lockOf('heron', [], ['heron'])).toBeUndefined();
    expect(lockOf('eel', ['heron'], ['heron'])).toBe('Rare.');
    expect(lockOf('eel', [], ['heron'])).toBe('Rare.');
  });

  it('locks everything without kept picks, and a second copy of a kept one', () => {
    expect(lockOf('heron', [])).toBe('Rare.');
    expect(locked('heron', { state: sparing, picked: [], kept: [] }).lockedReason).toBe('Rare.');
  });

  it('does not spare a limit without the flag', () => {
    const strict: ChoiceState = { limits: [{ options: ['heron'], max: 0, reason: 'Never.' }] };

    expect(locked('heron', { state: strict, picked: [], kept: ['heron'] }).lockedReason).toBe('Never.');
  });
});

describe('optionView of an option that can be picked again', () => {
  const again: ChoiceState = {
    options: { axe: { repeatable: true, confirm: { title: 'Sure?' } } },
    limits: [{ options: ['axe'], max: 2, reason: 'Two axes at most.' }],
  };
  const furtherOf = (id: string, picked: string[]) => optionView({ id }, { state: again, picked }).further;

  it('offers a further pick once it is picked, up to its limit', () => {
    expect(furtherOf('axe', [])).toBeUndefined();
    expect(furtherOf('axe', ['axe'])).toEqual({ confirm: { title: 'Sure?' } });
    expect(furtherOf('axe', ['axe', 'axe'])).toBeUndefined();
  });

  it('offers none that the plugin does not name', () => {
    expect(furtherOf('bow', ['bow'])).toBeUndefined();
  });
});
