import { describe, expect, it } from 'vitest';

import { createFakeHost } from './testing/index.ts';
import { scriptBundle } from './testing/repository.ts';
import { pickedIds } from './v1/picked-ids.ts';
import type { CharacterDraft, ChoiceSelection, StepIssue, StepOptions } from './v1/schema-types.ts';

const key = 'demo:class:warden#training';

const selections: { name: string; selection: ChoiceSelection | undefined; picked: string[] }[] = [
  { name: 'nothing', selection: undefined, picked: [] },
  { name: 'fixed options', selection: { options: ['climbing', 'stealth'] }, picked: ['climbing', 'stealth'] },
  { name: 'entries', selection: { entries: ['demo:skill:lore'] }, picked: ['demo:skill:lore'] },
  { name: 'a table result', selection: { rolls: [3], options: ['herder'] }, picked: ['herder'] },
  { name: 'a table without result', selection: { rolls: [9], options: [] }, picked: [] },
  { name: 'assigned targets', selection: { assign: { str: 2, dex: 0 } }, picked: ['str', 'dex'] },
  { name: 'arranged rolls', selection: { rolls: [8, 12], assign: { dex: 12 } }, picked: ['dex'] },
  { name: 'spent points', selection: { spend: { str: 3, dex: 0 } }, picked: ['str'] },
];

const candidates = [...new Set(selections.flatMap(({ picked }) => picked))];

const derived = `deriveStats(character) { return { values: character.values }; },
  resolveRoll() { return null; },`;

const offering = `definePlugin({ ${derived} options(request) { return request.character.data.offered; } });`;

function draft(offered: StepOptions, rest: Partial<CharacterDraft> = {}): CharacterDraft {
  return { systemId: 'demo', values: {}, choices: {}, entries: [], data: { offered }, ...rest } as CharacterDraft;
}

function check(script: string, character: CharacterDraft, api = '1.19'): StepIssue[] {
  const host = createFakeHost();
  host.load(scriptBundle('demo', script, api));
  return host.call('demo', 'validateStep', { workflow: 'create', step: 'training', character }) as StepIssue[];
}

function atMost(max: number, ...options: string[]): StepOptions {
  return { states: { [key]: { limits: [{ options, max, reason: 'Too many.' }] } } };
}

const tooMany: StepIssue = { code: 'limit-exceeded', message: 'Too many.', choice: key };

describe('picked ids', () => {
  it.each(selections)('of $name are the same in the app and in the shim', ({ selection, picked }) => {
    const limits = candidates.map((id) => ({ options: [id], max: 0, reason: id }));
    const choices: CharacterDraft['choices'] = selection ? { [key]: selection } : {};

    const issues = check(offering, draft({ states: { [key]: { limits } } }, { choices }));

    expect(pickedIds(selection).sort()).toEqual([...picked].sort());
    expect(issues.map((issue) => issue.message).sort()).toEqual([...picked].sort());
  });
});

describe('limits in validateStep', () => {
  const two = { choices: { [key]: { options: ['climbing', 'stealth'] } } };

  it('report a limit only once it is exceeded', () => {
    expect(check(offering, draft(atMost(2, 'climbing', 'stealth'), two))).toEqual([]);
    expect(check(offering, draft(atMost(1, 'climbing', 'stealth'), two))).toEqual([tooMany]);
    expect(check(offering, draft(atMost(1, 'climbing', 'lore'), two))).toEqual([]);
  });

  it('lock an option outright with a maximum of 0', () => {
    expect(check(offering, draft(atMost(0, 'stealth'), two))).toEqual([tooMany]);
    expect(check(offering, draft(atMost(0, 'lore'), two))).toEqual([]);
  });

  it('count the top-level entries of the character against the offer, without a choice', () => {
    const offer = { limits: [{ options: ['demo:item:rope'], max: 0, reason: 'Too heavy.' }] };
    const nested = [{ id: 'demo:item:pack', children: [{ id: 'demo:item:rope' }] }];

    expect(check(offering, draft({ offer }, { entries: [{ id: 'demo:item:rope' }] }))).toEqual([
      { code: 'limit-exceeded', message: 'Too heavy.' },
    ]);
    expect(check(offering, draft({ offer }, { entries: nested }))).toEqual([]);
  });

  it('add to the issues of the hook validateStep', () => {
    const script = `definePlugin({ ${derived}
      options(request) { return request.character.data.offered; },
      validateStep() { return [{ code: 'own', message: 'Own.' }]; },
    });`;

    expect(check(script, draft(atMost(0, 'stealth'), two))).toEqual([{ code: 'own', message: 'Own.' }, tooMany]);
  });

  it('fail when options fails', () => {
    const script = `definePlugin({ ${derived} options() { throw new Error('broken options'); } });`;

    expect(() => check(script, draft({}))).toThrow('broken options');
  });

  it('leave a plugin of an older minor as it was, without a call of options', () => {
    const script = `definePlugin({ ${derived}
      options() { throw new Error('must not be called'); },
      validateStep() { return []; },
    });`;

    expect(check(script, draft(atMost(0, 'stealth'), two), '1.18')).toEqual([]);
  });
});
