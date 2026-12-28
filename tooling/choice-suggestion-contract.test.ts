import { describe, expect, it } from 'vitest';

import { schemaErrors } from '../src/packages/cli/src/schema-errors.ts';
import { createFakeHost } from '../src/packages/plugin-api/src/testing/index.ts';
import { scriptBundle } from '../src/packages/plugin-api/src/testing/repository.ts';

const key = 'demo:class:warden#scores';

function optionsWith(state: unknown) {
  return { states: { [key]: state } };
}

describe('a suggested choice of API 1.42', () => {
  it.each([
    ['numbers with the entry they belong to', { selection: { assign: { might: 15 } }, from: 'demo:class:warden' }],
    ['picks without an entry', { selection: { options: ['climbing'] } }],
    ['points', { selection: { spend: { might: 3 } } }],
    ['rolls with their places', { selection: { rolls: [4, 9], assign: { might: 9, wits: 4 } } }],
  ])('is accepted by the schema: %s', (_, suggestion) => {
    const options = optionsWith({ suggestion, options: { might: { recommended: true } } });

    expect(schemaErrors('StepOptions', options)).toEqual([]);
  });

  it.each([
    ['without a selection', { suggestion: { from: 'demo:class:warden' } }],
    ['with an unknown part', { suggestion: { selection: {}, note: 'x' } }],
    ['with a mark that is no yes or no', { options: { might: { recommended: 'yes' } } }],
  ])('is refused by the schema %s', (_, state) => {
    expect(schemaErrors('StepOptions', optionsWith(state))).not.toEqual([]);
  });

  it('leaves a plugin of the minor before running as it did', () => {
    const host = createFakeHost();
    host.load(
      scriptBundle(
        'demo',
        `definePlugin({ deriveStats(character) { return { values: character.values }; }, resolveRoll() { return null; },
          options() { return { states: { '${key}': { options: { might: { description: 'Strong.' } } } } }; } });`,
        '1.41',
      ),
    );
    const character = { systemId: 'demo', values: {}, choices: {}, entries: [] };

    expect(host.call('demo', 'options', { workflow: 'create', step: 'scores', character })).toEqual(
      optionsWith({ options: { might: { description: 'Strong.' } } }),
    );
  });
});
