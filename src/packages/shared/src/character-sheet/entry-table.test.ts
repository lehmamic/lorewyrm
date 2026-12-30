import { describe, expect, it } from 'vitest';

import type { Choice, Entry, RollDescription, Sheet, SheetAction, SheetField } from '@lorewyrm/plugin-api';

import type { EntryViewValues, ViewBadge } from '../compendium/read-entry-view';
import type { ChosenList, PickDefinition, PickMember } from '../features/chosen-lists';
import { packFind } from '../rule-engine/pack-find';
import {
  entryTableGroups,
  type EntryTableView,
  groupedResourceKeys,
  offeredMarks,
  splitLists,
  withMark,
} from './entry-table';
import type { SheetContent } from './sheet-content';

const field: SheetField = { id: 'verses', widget: 'entries', bind: 'entries.verse', table: true };

const rolls: RollDescription[] = [
  { id: 'dart', type: 'attack', entry: 'x:verse:dart', text: '+5' },
  { id: 'dart-hit', type: 'damage', entry: 'x:verse:dart', text: '1d10' },
  { id: 'hush', type: 'save', entry: 'x:verse:hush', text: 'DC 13' },
  { id: 'storm', type: 'attack', entry: 'x:verse:storm', text: '+5' },
  { id: 'storm-save', type: 'save', entry: 'x:verse:storm', text: 'DC 13' },
  { id: 'storm-hit', type: 'damage', entry: 'x:verse:storm', text: '2d6' },
  ...[1, 2, 3, 4, 5].map((die): RollDescription => ({
    id: `five-${die}`,
    type: 'damage',
    entry: 'x:verse:five',
    text: `${die}d4`,
  })),
  { id: 'mend', type: 'damage', entry: 'x:verse:mend', text: '1d8+3', damageType: 'Healing' },
  { id: 'loose', type: 'damage', text: '1d4' },
];

const resources = {
  first: { max: 4, recharge: 'long' },
  pact: { max: 2, recharge: 'short' },
  second: { max: 2 },
  gift: { max: 1 },
  none: { max: 0 },
};

const verse = (slug: string, description?: string): Entry => ({
  id: `x:verse:${slug}`,
  type: 'verse',
  name: { en: slug, de: `${slug} (de)` },
  ...(description && { description: { en: description, de: description } }),
  data: {},
});

type Listed = { slug: string; group?: string };

type ContentOptions = {
  listed: Listed[];
  groups?: { id: string; resources?: string[] }[];
  actions?: SheetAction[];
  described?: Record<string, string>;
  used?: Record<string, number>;
};

function contentOf({ listed, groups, actions, described = {}, used = {} }: ContentOptions): SheetContent {
  const entries = new Map(listed.map(({ slug }) => [`x:verse:${slug}`, verse(slug, described[slug])]));
  return {
    character: { systemId: 'x', values: {}, choices: {}, entries: [], play: { used } },
    data: {
      stats: {
        values: {},
        resources,
        entries: listed.map(({ slug, group }) => ({ id: `x:verse:${slug}`, ...(group && { group }) })),
        groups: groups?.map(({ id, resources: keys }) => ({
          id,
          label: { en: id },
          ...(keys && { resources: keys }),
        })),
        actions,
      },
      rolls,
      hasFailed: false,
    },
    find: packFind((id) => entries.get(id) ?? null, {}),
  };
}

const values = (facts: Record<string, [string, string]>, badges: ViewBadge[] = []): EntryViewValues => ({
  isStatblock: false,
  subtitle: null,
  facts: Object.entries(facts).map(([id, [label, value]]) => ({ id, label, value })),
  badges,
  scores: [],
});

function viewOf(
  byId: Record<string, EntryViewValues> = {},
  { locked = [] as string[], language = 'en' as 'en' | 'de' } = {},
): EntryTableView {
  return {
    localize: (text) => text[language] ?? text.en!,
    measure: (text) => text,
    valuesOf: ({ id }) => byId[id.split(':')[2]!] ?? null,
    isLocked: (id) => locked.includes(id.split(':')[2]!),
  };
}

const rowsOf = (content: SheetContent, view = viewOf()) =>
  entryTableGroups(field, content, view).flatMap(({ rows }) => rows);

describe('Rolls of an entry table', () => {
  const [dart, hush, storm, five, mend, plain] = rowsOf(
    contentOf({ listed: ['dart', 'hush', 'storm', 'five', 'mend', 'plain'].map((slug) => ({ slug })) }),
  );

  it('takes an attack with its damage by the entry', () => {
    expect(dart).toMatchObject({ checks: [{ roll: { id: 'dart' }, damage: [{ id: 'dart-hit' }] }], damage: [] });
  });

  it('takes a save without dice', () => {
    expect(hush).toMatchObject({ checks: [{ roll: { id: 'hush' }, damage: [] }], damage: [] });
  });

  it('shows the damage at the attack and at the save of one entry', () => {
    expect(storm!.checks.map(({ roll, damage }) => [roll.id, damage.map(({ id }) => id)])).toEqual([
      ['storm', ['storm-hit']],
      ['storm-save', ['storm-hit']],
    ]);
    expect(storm!.damage).toEqual([]);
  });

  it('keeps several damage rolls and healing without a check', () => {
    expect(five!.damage.map(({ text }) => text)).toEqual(['1d4', '2d4', '3d4', '4d4', '5d4']);
    expect(mend).toMatchObject({ checks: [], damage: [{ id: 'mend' }] });
  });

  it('has no rolls without one that names the entry', () => {
    expect(plain).toMatchObject({ checks: [], damage: [] });
  });
});

describe('Details of an entry table', () => {
  const facts = values({
    level: ['Level', '1'],
    castingTime: ['Casting time', 'Action'],
    range: ['Range', '60 ft.'],
    duration: ['Duration', '1 minute'],
    components: ['Components', 'V, S'],
  });

  it('puts time and range into their columns and leaves the level to the heading', () => {
    const [row] = rowsOf(contentOf({ listed: [{ slug: 'dart' }] }), viewOf({ dart: facts }));

    expect(row).toMatchObject({ time: 'Action', range: '60 ft.', properties: '1 minute · V, S' });
  });

  it('prefers the facts at the head of the description', () => {
    const german = values({
      castingTime: ['Zeitaufwand', 'Action'],
      range: ['Reichweite', '60 ft.'],
      duration: ['Wirkungsdauer', '1 minute'],
    });
    const described = { dart: '**Zeitaufwand:** Aktion\n**Wirkungsdauer:** 1 Minute\n\nText.' };

    const [row] = rowsOf(
      contentOf({ listed: [{ slug: 'dart' }], described }),
      viewOf({ dart: german }, { language: 'de' }),
    );

    expect(row).toMatchObject({ name: 'dart (de)', time: 'Aktion', range: '60 ft.', properties: '1 Minute' });
  });

  it('makes a mark of an explained badge and a word of the others', () => {
    const badges: ViewBadge[] = [
      { id: 'focus', label: 'Focus', entry: 'x:rule:focus' },
      { id: 'quiet', label: 'Quiet', description: 'No sound.' },
      { id: 'ritual', label: 'Ritual' },
      { id: 'material', label: 'Material component' },
    ];

    const [row] = rowsOf(
      contentOf({ listed: [{ slug: 'dart' }] }),
      viewOf({ dart: values({ components: ['Components', 'M'] }, badges) }),
    );

    expect(row).toMatchObject({
      properties: 'M · Ritual',
      markIds: ['focus', 'quiet'],
      marks: [
        { label: 'Focus', entry: 'x:rule:focus' },
        { label: 'Quiet', description: 'No sound.' },
      ],
    });
  });

  it('names the material when there are no components', () => {
    const [row] = rowsOf(
      contentOf({ listed: [{ slug: 'dart' }] }),
      viewOf({ dart: values({}, [{ id: 'material', label: 'Material component' }]) }),
    );

    expect(row!.properties).toBe('Material component');
  });

  it('shows only the name of an entry from a closed book', () => {
    const view = viewOf({ dart: facts }, { locked: ['dart'] });

    const [row] = rowsOf(contentOf({ listed: [{ slug: 'dart' }] }), view);

    expect(row).toMatchObject({
      name: 'dart',
      isLocked: true,
      time: null,
      range: null,
      properties: null,
      marks: [],
      markIds: [],
    });
  });
});

describe('Groups of an entry table', () => {
  const groups = [
    { id: 'hums' },
    { id: 'first', resources: ['first', 'pact', 'unknown', 'none'] },
    { id: 'second', resources: ['second'] },
    { id: 'third', resources: ['none', 'unknown'] },
  ];

  it('keeps the order of the plugin, ends with the others and drops empty groups without uses', () => {
    const content = contentOf({
      listed: [{ slug: 'storm' }, { slug: 'dart', group: 'first' }, { slug: 'hush', group: 'gone' }],
      groups,
      used: { first: 1 },
    });

    const shown = entryTableGroups(field, content, viewOf());

    expect(shown.map(({ id, rows }) => [id, rows.map(({ name, group }) => `${name} in ${group}`)])).toEqual([
      ['first', ['dart in first']],
      ['second', []],
      ['_other', ['storm in null', 'hush in null']],
    ]);
    expect(shown[0]!.resources.map(({ key, used }) => [key, used])).toEqual([
      ['first', 1],
      ['pact', 0],
    ]);
  });

  it('shows groups with uses for a character without entries', () => {
    const shown = entryTableGroups(field, contentOf({ listed: [], groups }), viewOf());

    expect(shown.map(({ id }) => id)).toEqual(['first', 'second']);
  });

  it('keeps the order of the entries within a group', () => {
    const listed = ['mend', 'dart', 'hush'].map((slug) => ({ slug, group: 'hums' }));

    expect(rowsOf(contentOf({ listed, groups })).map(({ name }) => name)).toEqual(['mend', 'dart', 'hush']);
  });

  it('gives a row the uses of its actions unless they stand at its heading', () => {
    const action = (resource: string): SheetAction => ({
      id: resource,
      label: { en: resource },
      entry: 'x:verse:dart',
      resource,
    });
    const content = contentOf({
      listed: [{ slug: 'dart', group: 'first' }],
      groups,
      actions: [action('first'), action('gift'), action('none')],
    });

    const [row] = rowsOf(content);

    expect(row!.uses.map(({ key }) => key)).toEqual(['gift']);
  });

  it('offers the marks that occur and keeps only their entries in their groups', () => {
    const marked = values({}, [{ id: 'focus', label: 'Focus', description: 'One at a time.' }]);
    const listed = [{ slug: 'dart', group: 'first' }, { slug: 'hush', group: 'first' }, { slug: 'mend' }];
    const shown = entryTableGroups(field, contentOf({ listed, groups }), viewOf({ dart: marked, mend: marked }));

    expect(offeredMarks(shown)).toEqual([{ id: 'focus', label: 'Focus' }]);
    expect(withMark(shown, 'focus').map(({ id, resources: uses, rows }) => [id, uses.length, rows.length])).toEqual([
      ['first', 2, 1],
      ['_other', 0, 1],
    ]);
  });
});

describe('Resources at the groups', () => {
  const sheet = (table: boolean): Sheet => ({
    sections: [{ id: 'verses', label: { en: 'Verses' }, fields: [{ ...field, table }] }],
  });
  const { stats } = contentOf({
    listed: [],
    groups: [{ id: 'first', resources: ['first', 'pact', 'none', 'unknown'] }],
  }).data;

  it('names the usable resources of the groups', () => {
    expect([...groupedResourceKeys(sheet(true), stats)]).toEqual(['first', 'pact']);
  });

  it('names none without a table field or without groups', () => {
    expect(groupedResourceKeys(sheet(false), stats).size).toBe(0);
    expect(groupedResourceKeys(undefined, stats).size).toBe(0);
    expect(groupedResourceKeys(sheet(true), { values: {}, resources }).size).toBe(0);
  });
});

const pick = (from: PickDefinition['from'], more: Partial<PickDefinition> = {}): PickMember => {
  const choice: Extract<Choice, { type: 'pick' }> = { id: 'one', type: 'pick', count: 1, from, ...more };
  return { key: 'x:calling:one#one', choice, step: { id: 'one', kind: 'choices', label: { en: 'One' } } };
};

const listOf = (changing: PickMember[], members: PickMember[] = changing): ChosenList => ({
  id: 'list',
  list: null,
  featureId: 'x:feature:one',
  members,
  changing,
  isGap: false,
  occasions: [],
});

describe('Lists that belong to a table', () => {
  const ofVerses = () => pick({ types: ['verse'] });
  const inTable = (list: ChosenList, tableField: SheetField | null = field) =>
    splitLists(
      [list],
      tableField,
      packFind(() => null, {}),
    ).inTable.length === 1;

  it.each([
    ['one choice by its types', listOf([ofVerses()])],
    ['one choice by its ids', listOf([pick({ ids: ['x:verse:dart', 'x:verse:hush'] })])],
    ['several choices joined to one list', listOf([ofVerses(), ofVerses()])],
    ['changing members only, whatever the others offer', listOf([ofVerses()], [pick({ types: ['token'] })])],
  ])('claims %s', (_, list) => {
    expect(inTable(list)).toBe(true);
  });

  it.each([
    ['another type', listOf([pick({ types: ['token'] })])],
    ['mixed types', listOf([pick({ types: ['verse', 'token'] })])],
    ['mixed ids', listOf([pick({ ids: ['x:verse:dart', 'x:token:fork'] })])],
    ['one member of another type', listOf([ofVerses(), pick({ types: ['token'] })])],
    ['options of its own', listOf([pick({ types: ['verse'] }, { options: [{ id: 'a', label: { en: 'A' } }] })])],
    ['nothing that says what it offers', listOf([pick(undefined)])],
    ['nothing chosen that could change', listOf([], [ofVerses()])],
  ])('leaves %s to the features', (_, list) => {
    expect(inTable(list)).toBe(false);
  });

  it('claims nothing when the table is not shown', () => {
    const list = listOf([ofVerses()]);

    expect(
      splitLists(
        [list],
        null,
        packFind(() => null, {}),
      ),
    ).toEqual({ inTable: [], others: [list] });
  });

  it('reads the type of a field bound with a colon', () => {
    expect(inTable(listOf([ofVerses()]), { ...field, bind: 'entries:verse' })).toBe(true);
  });
});
