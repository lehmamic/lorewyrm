import { describe, expect, it } from 'vitest';

import type { PluginPack } from '@lorewyrm/plugin-api';

import type { SheetContent } from './sheet-content';
import { arrangeSections, openPanel, panelIds, type SheetLayout, sheetLayout, startTabId } from './sheet-layout';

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

describe('sheetLayout', () => {
  it('leaves out a tab whose sections have nothing to show or are all in the header', () => {
    expect(sheetLayout(sheet, contentWith({})).tabs.map((tab) => tab.id)).toEqual(['combat']);
  });

  it('shows a tab as soon as one of its fields has content', () => {
    expect(sheetLayout(sheet, contentWith({ slots: { max: 2 } })).tabs.map((tab) => tab.id)).toEqual([
      'combat',
      'magic',
    ]);
  });
});

type Section = SheetLayout['others'][number];

function section(id: string, place: { area?: Section['area']; tab?: string } = {}): Section {
  return { id, label: { en: id }, fields: [{ id, widget: 'number', bind: `values.${id}` }], ...place };
}

const abilities = section('abilities', { area: 'start' });
const skills = section('skills', { area: 'start' });
const senses = section('senses', { area: 'side' });
const head = section('head', { area: 'header' });
const untabbed = section('untabbed');
const attacks = section('attacks', { tab: 'combat' });
const spells = section('spells', { tab: 'magic', area: 'start' });
const tabs = [
  { id: 'combat', label: { en: 'Combat' } },
  { id: 'magic', label: { en: 'Magic' } },
];

function placed(others: Section[], shownTabs: SheetLayout['tabs'], isNarrow: boolean) {
  const arrangement = arrangeSections({ others, tabs: shownTabs }, isNarrow);
  const ids = (sections: Section[]) => sections.map(({ id }) => id);
  return {
    header: ids(arrangement.header),
    start: ids(arrangement.start),
    main: ids(arrangement.main),
    side: ids(arrangement.side),
    panels: Object.fromEntries(arrangement.panels.map((panel) => [panel.id, ids(panel.sections)])),
    defaultPanel: arrangement.defaultPanel,
  };
}

describe('arrangeSections', () => {
  const all = [abilities, senses, head, untabbed, attacks, skills, spells];
  const wide = {
    header: ['head'],
    start: ['abilities', 'skills'],
    main: ['untabbed'],
    side: ['senses'],
    panels: { combat: ['attacks'], magic: ['spells'] },
    defaultPanel: 'combat',
  };
  const narrow = {
    header: ['head'],
    start: [],
    main: ['untabbed'],
    side: [],
    panels: { _start: ['abilities', 'skills', 'senses'], combat: ['attacks'], magic: ['spells'] },
    defaultPanel: 'combat',
  };
  const nothing = { header: [], start: [], main: [], side: [], panels: {}, defaultPanel: undefined };

  it.each([
    ['a wide sheet', all, tabs, false, wide],
    ['a narrow sheet, start above side', all, tabs, true, narrow],
    [
      'one section in start',
      [abilities, attacks],
      tabs.slice(0, 1),
      true,
      { ...nothing, panels: { _start: ['abilities'], combat: ['attacks'] }, defaultPanel: 'combat' },
    ],
    [
      'only side beside the tabs',
      [senses, attacks],
      tabs.slice(0, 1),
      true,
      { ...nothing, side: ['senses'], panels: { combat: ['attacks'] }, defaultPanel: 'combat' },
    ],
    [
      'no tabs',
      [abilities, senses, untabbed],
      [],
      true,
      { ...nothing, start: ['abilities'], main: ['untabbed'], side: ['senses'] },
    ],
    ['tabs that show nothing', [abilities, senses], [], true, { ...nothing, start: ['abilities'], side: ['senses'] }],
  ])('places every section once on %s', (_, others, shownTabs, isNarrow, expected) => {
    const result = placed(others, shownTabs, isNarrow);

    expect(result).toEqual(expected);
    expect(Object.keys(result.panels)).toEqual(Object.keys(expected.panels));
    const { header, start, main, side, panels } = result;
    expect([...header, ...start, ...main, ...side, ...Object.values(panels).flat()].sort()).toEqual(
      others.map(({ id }) => id).sort(),
    );
  });

  it.each([
    ['combat', false, 'combat'],
    ['magic', true, 'magic'],
    ['nothing', true, 'combat'],
    [null, true, 'combat'],
    [startTabId, true, startTabId],
    [startTabId, false, 'combat'],
  ])('opens for the request %s, narrow %s, the tab %s', (requested, isNarrow, open) => {
    expect(openPanel(arrangeSections({ others: all, tabs }, isNarrow), requested)).toBe(open);
  });

  it('names the default tab first', () => {
    expect(panelIds(arrangeSections({ others: all, tabs }, true))).toEqual(['combat', '_start', 'magic']);
    expect(panelIds(arrangeSections({ others: all, tabs }, false))).toEqual(['combat', 'magic']);
    expect(panelIds(arrangeSections({ others: [abilities], tabs: [] }, true))).toEqual([]);
  });
});

describe('a section of the area preview', () => {
  it('is not on the sheet and opens no tab', () => {
    const beside: Sheet = {
      tabs: [{ id: 'combat', label: { en: 'Combat' } }],
      sections: [section('head'), section('known', { area: 'preview' })],
    };

    expect(sheetLayout(beside, contentWith({})).others.map(({ id }) => id)).toEqual(['head']);
  });
});
