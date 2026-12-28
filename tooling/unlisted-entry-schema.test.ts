import { describe, expect, it } from 'vitest';

import { schemaErrors } from '../src/packages/cli/src/schema-errors.ts';

function packWith(entry: object) {
  return { entries: [{ id: 'sample:gadget:widget', type: 'gadget', name: { en: 'Widget' }, ...entry }] };
}

describe('an entry that the default compendium list leaves out', () => {
  it.each([
    ['unlisted', { unlisted: true }],
    ['listed by name', { unlisted: false }],
    ['silent about it', {}],
  ])('is accepted when %s', (_, entry) => {
    expect(schemaErrors('PluginPack', packWith(entry))).toEqual([]);
  });

  it('is refused when the mark is no boolean', () => {
    expect(schemaErrors('PluginPack', packWith({ unlisted: 'yes' }))).not.toEqual([]);
  });
});
