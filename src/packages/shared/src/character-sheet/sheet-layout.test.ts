import { describe, expect, it } from 'vitest';

import type { PluginPack } from '@lorewyrm/plugin-api';

import type { SheetContent } from './sheet-content';
import { shownTabs } from './sheet-layout';

type Sheet = NonNullable<PluginPack['sheet']>;

const sheet: Sheet = {
  tabs: [
    { id: 'combat', label: { en: 'Combat' } },
    { id: 'magic', label: { en: 'Magic' } },
    { id: 'header', label: { en: 'Header only' } },
  ],
  header: { identity: 'who' },
  sections: [
    { id: 'who', tab: 'header', label: { en: 'Who' }, fields: [{ id: 'level', widget: 'number', bind: 'level' }] },
    {
      id: 'attacks',
      tab: 'combat',
      label: { en: 'Attacks' },
      fields: [{ id: 'str', widget: 'number', bind: 'values.str' }],
    },
    {
      id: 'spells',
      tab: 'magic',
      label: { en: 'Spells' },
      fields: [{ id: 'slots', widget: 'resource-list', bind: 'resources.slots', hideEmpty: true }],
    },
  ],
};

function contentWith(resources: Record<string, { max: number }>): SheetContent {
  return {
    character: { systemId: 'demo', level: 1, values: {}, choices: {}, entries: [] },
    data: { stats: { values: { str: 3 }, resources }, rolls: [], hasFailed: false },
    find: () => null,
  };
}

describe('shownTabs', () => {
  it('leaves out a tab whose sections have nothing to show or are all in the header', () => {
    expect(shownTabs(sheet, contentWith({})).map((tab) => tab.id)).toEqual(['combat']);
  });

  it('shows a tab as soon as one of its fields has content', () => {
    expect(shownTabs(sheet, contentWith({ slots: { max: 2 } })).map((tab) => tab.id)).toEqual(['combat', 'magic']);
  });
});
