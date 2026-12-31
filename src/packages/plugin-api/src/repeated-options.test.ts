import { describe, expect, it } from 'vitest';

import { chosenOptions } from './character-entries.ts';
import { choiceKey, numberedPicks, pickKey, pickWithin, splitPickKey } from './helpers.ts';
import { createFakeHost } from './testing/index.ts';
import { scriptBundle } from './testing/repository.ts';
import type { ChoiceSelection, StepIssue, StepOptions } from './v1/schema-types.ts';

const key = 'demo:class:warden#training';
const script = `definePlugin({
  deriveStats(character) { return { values: character.values }; },
  resolveRoll() { return null; },
  options(request) { return request.character.data.offered; },
});`;

type Check = { kept?: object; api?: string; choices?: object[] };

function issuesOf(state: object | undefined, selection: ChoiceSelection, { kept, api = '1.63', choices }: Check) {
  const host = createFakeHost();
  host.load(scriptBundle('demo', script, api));
  const offered = { ...(state && { states: { [key]: state } }), choices } as StepOptions;
  const character = { systemId: 'demo', values: {}, choices: { [key]: selection }, entries: [], data: { offered } };
  return (
    host.call('demo', 'validateStep', { workflow: 'create', step: 'training', character, kept }) as StepIssue[]
  ).map(({ code, choice }) => [code, choice]);
}

describe('an option that is picked again', () => {
  const twice = { options: ['bead', 'bead'] };
  const repeatable = { options: { bead: { repeatable: true } } };

  it('is refused unless the plugin names it', () => {
    expect(issuesOf({}, twice, {})).toEqual([['repeated-option', key]]);
    expect(issuesOf({}, { entries: ['demo:feat:a', 'demo:feat:a'] }, {})).toEqual([['repeated-option', key]]);
    expect(issuesOf(repeatable, twice, {})).toEqual([]);
    expect(issuesOf({}, { options: ['bead', 'bell'] }, {})).toEqual([]);
  });

  it('is refused in an offered choice without a state too', () => {
    const choice = { id: 'training', type: 'pick', count: 2, options: [{ id: 'bead' }] };

    expect(issuesOf(undefined, twice, { choices: [{ key, choice }] })).toEqual([['repeated-option', key]]);
  });

  it('is limited like every other option', () => {
    const limits = [{ options: ['bead'], max: 2, reason: 'Two.' }];

    expect(issuesOf({ ...repeatable, limits }, twice, {})).toEqual([]);
    expect(issuesOf({ ...repeatable, limits }, { options: ['bead', 'bead', 'bead'] }, {})).toEqual([
      ['limit-exceeded', key],
    ]);
  });

  it('stays when the character had it, and in a plugin for an older API', () => {
    expect(issuesOf({}, twice, { kept: { choices: { [key]: twice }, entries: [] } })).toEqual([]);
    expect(issuesOf({}, twice, { api: '1.60' })).toEqual([]);
  });
});

describe('the keys of a further pick', () => {
  it('end with its number, the first one keeps the plain key', () => {
    expect(choiceKey('demo:feat:a', 'skill')).toBe('demo:feat:a#skill');
    expect(choiceKey('demo:feat:a', 'skill', 2)).toBe('demo:feat:a#skill@2');
    expect(splitPickKey('demo:feat:a#skill@12')).toEqual({ base: 'demo:feat:a#skill', pick: 12 });
    expect(splitPickKey('demo:feat:a#skill')).toEqual({ base: 'demo:feat:a#skill', pick: 1 });
    expect(pickKey('demo:feat:a#skill', 1)).toBe('demo:feat:a#skill');
  });

  it('take over the number of the pick around them', () => {
    expect(pickWithin(1, 3)).toBe(3);
    expect(pickWithin(2, 1)).toBe(2);
  });

  it('count the picks of each option on its own', () => {
    expect(numberedPicks(['a', 'b', 'a'])).toEqual([
      { id: 'a', pick: 1 },
      { id: 'b', pick: 1 },
      { id: 'a', pick: 2 },
    ]);
  });

  it('name an option once per pick', () => {
    const choice = { id: 'gift', type: 'pick' as const, count: 2, options: [{ id: 'bead' }, { id: 'bell' }] };

    expect(chosenOptions(choice, { options: ['bead', 'bead'] }).map(({ id }) => id)).toEqual(['bead', 'bead']);
  });
});
