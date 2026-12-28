import { describe, expect, it } from 'vitest';

import { schemaErrors } from '../src/packages/cli/src/schema-errors.ts';
import { createFakeHost } from '../src/packages/plugin-api/src/testing/index.ts';
import { scriptBundle } from '../src/packages/plugin-api/src/testing/repository.ts';

const label = { en: 'Knack' };
const choice = { id: 'knack', type: 'pick', label, count: 1, options: [{ id: 'hide', label, description: label }] };

describe('the choices of a stat block of API 1.45', () => {
  it.each([
    ['StatblockChoices', [choice]],
    ['StatblockReadRequest', { name: 'Toad', choices: { knack: { options: ['hide'] } } }],
    ['StatblockReadRequest', { name: 'Toad' }],
  ] as const)('are accepted by the schema of %s', (definition, value) => {
    expect(schemaErrors(definition, value)).toEqual([]);
  });

  it.each([
    ['another type', [{ ...choice, type: 'roll' }]],
    ['a text instead of options', [{ ...choice, options: 'hide or paws' }]],
    ['no option', [{ ...choice, options: [] }]],
    ['no pick at all', [{ ...choice, count: 0 }]],
    ['no label', [{ id: 'knack', type: 'pick', count: 1, options: choice.options }]],
  ])('are refused by the schema with %s', (_, choices) => {
    expect(schemaErrors('StatblockChoices', choices)).not.toEqual([]);
  });

  it.each(['1.4', '1.42'])('leave a plugin of API %s running as it did', (api) => {
    const host = createFakeHost();
    host.load(
      scriptBundle(
        'demo',
        `definePlugin({ deriveStats(character) { return { values: character.values }; }, resolveRoll() { return null; },
          readStatblock(request) { return { traits: Object.keys(request).join(' ') }; } });`,
        api,
      ),
    );
    const request = { name: 'Toad', data: { hp: 3 } };

    expect(host.call('demo', 'statblockChoices', request)).toEqual([]);
    expect(host.call('demo', 'readStatblock', request)).toEqual({ traits: 'name data' });
  });
});
