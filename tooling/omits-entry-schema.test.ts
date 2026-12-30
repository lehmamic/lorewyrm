import { describe, expect, it } from 'vitest';

import { schemaErrors } from '../src/packages/cli/src/schema-errors.ts';

function packWith(omits: unknown) {
  return { entries: [{ id: 'sample:gadget:widget', type: 'gadget', name: { en: 'Widget' }, omits }] };
}

describe('the parts that an entry leaves out on purpose', () => {
  it.each([
    [['image', 'tags', 'wordForms', 'listForms']],
    [['choices', 'grants', 'rolls', 'progression', 'prerequisites', 'params', 'capacity', 'contents', 'rollTable']],
    [['data', 'data.choices']],
    [['name.de', 'description', 'description.de', 'summary']],
  ])('are accepted: %j', (omits) => {
    expect(schemaErrors('PluginPack', packWith(omits))).toEqual([]);
  });

  it.each([['image'], [['picture']], [['choices.0']], [['data.']], [['unlisted']]])('are refused: %j', (omits) => {
    expect(schemaErrors('PluginPack', packWith(omits))).not.toEqual([]);
  });
});
