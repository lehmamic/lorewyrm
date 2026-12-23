import { describe, expect, it } from 'vitest';

import { schemaErrors } from '../src/packages/cli/src/schema-errors.ts';

function packWith(values: unknown) {
  return { entries: [], rarity: { key: 'grade', values } };
}

describe('the rarity of a pack', () => {
  it.each([1, 6])('accepts level %i', (level) => {
    expect(schemaErrors('PluginPack', packWith({ fine: { level, name: { en: 'Fine' } } }))).toEqual([]);
  });

  it.each([0, 7, 1.5])('rejects level %d', (level) => {
    expect(schemaErrors('PluginPack', packWith({ fine: { level, name: { en: 'Fine' } } }))).not.toEqual([]);
  });

  it('rejects a scale without values', () => {
    expect(schemaErrors('PluginPack', packWith({}))).not.toEqual([]);
  });
});
