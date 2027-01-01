import { describe, expect, it } from 'vitest';

import type { Entry, PluginPack, SheetField } from '@lorewyrm/plugin-api';

import { packFind } from '../rule-engine/pack-find';
import { hasContent, type SheetContent, shownEntries, shownFields, usedEntries } from './sheet-content';
import { sheetLayout } from './sheet-layout';

const entry = (slug: string, type: string, tags?: string[]) =>
  ({ id: `demo:${type}:${slug}`, type, name: { en: slug }, tags }) as Entry;

const entries = [
  entry('hook', 'training', ['arms']),
  entry('coat', 'training', ['armour']),
  entry('oath', 'training', ['oath']),
  entry('harbour', 'tongue'),
];

function contentWith(active: { id: string; roles?: string[] }[]): SheetContent {
  return {
    character: { systemId: 'demo', level: 1, values: {}, choices: {}, entries: [] },
    data: { stats: { values: {}, entries: active }, rolls: [], hasFailed: false },
    find: packFind((id) => entries.find((candidate) => candidate.id === id) ?? null, {}),
  };
}

it('asks for the entries of running work and skips what is left of removed work', () => {
  const work = { entry: 'demo:supply:rope', cost: { amount: 3, currency: 'crowns' }, days: 5, done: 0 };
  const { character, data } = contentWith([]);
  const play = { crafting: { rope: work, gone: { done: 1 } as typeof work } };

  expect(usedEntries({ ...character, play }, data)).toEqual(['demo:supply:rope']);
});

it('asks for the entry an item holds, so its name shows', () => {
  const { character, data } = contentWith([]);
  const play = { inventory: { sheet: { entry: 'demo:gear:sheet', quantity: 1, holds: 'demo:tune:ebb' } } };

  expect(usedEntries({ ...character, play }, data)).toEqual(['demo:gear:sheet', 'demo:tune:ebb']);
});

const content = contentWith([
  ...entries.map(({ id }) => ({ id, roles: ['proficiency'] })),
  { id: 'demo:training:lost', roles: ['proficiency'] },
]);

const field = (filter: Partial<SheetField>): SheetField => ({
  id: 'group',
  widget: 'entries',
  bind: 'entries.training',
  ...filter,
});

const shown = (filter: Partial<SheetField>, from = content) => shownEntries(field(filter), from).map(({ id }) => id);

describe('shownEntries', () => {
  it.each<[string, Partial<SheetField>, string[]]>([
    ['a tag', { from: { tags: ['arms'] } }, ['demo:training:hook']],
    ['one of several tags', { from: { anyTags: ['arms', 'armour'] } }, ['demo:training:hook', 'demo:training:coat']],
    ['a type', { bind: 'entries.tongue', from: { types: ['tongue'] } }, ['demo:tongue:harbour']],
    ['a type that the bind does not give', { from: { types: ['tongue'] } }, []],
    ['a tag and a role', { from: { tags: ['arms'] }, roles: ['expertise'] }, []],
    [
      'ids that are left out',
      { from: { types: ['training'], exceptIds: ['demo:training:oath'] } },
      ['demo:training:hook', 'demo:training:coat', 'demo:training:lost'],
    ],
    ['a tag nothing has', { from: { tags: ['boats'] } }, []],
  ])('filters by %s', (_, filter, expected) => {
    expect(shown(filter)).toEqual(expected);
  });

  it('keeps an entry that cannot be found out of a group with tags, but in a list without a filter', () => {
    const lost = contentWith([{ id: 'demo:training:lost' }]);

    expect(shown({ from: { tags: ['arms'] } }, lost)).toEqual([]);
    expect(shown({}, lost)).toEqual(['demo:training:lost']);
  });

  it('keeps an entry of a closed book, which comes without tags, only in a group by type', () => {
    const closed = entry('hook', 'training', []);
    const withClosedBook = { ...contentWith([{ id: closed.id }]), find: packFind(() => closed, {}) };

    expect(shown({ from: { tags: ['arms'] } }, withClosedBook)).toEqual([]);
    expect(shown({ from: { types: ['training'] } }, withClosedBook)).toEqual(['demo:training:hook']);
  });

  it.each<[string, Partial<SheetField>, string[]]>([
    ['shows', { from: { ids: ['demo:training:gaff'] } }, ['demo:training:hook']],
    [
      'leaves out',
      { from: { types: ['training'], exceptIds: ['demo:training:gaff'] } },
      ['demo:training:coat', 'demo:training:oath', 'demo:training:lost'],
    ],
    ['keeps', { from: { ids: ['demo:training:lost'] } }, ['demo:training:lost']],
  ])('%s an entry that the filter names by a former or an unknown id', (_, filter, expected) => {
    const renamed: SheetContent = {
      ...content,
      find: packFind((id) => content.find(id === 'demo:training:gaff' ? 'demo:training:hook' : id), {}),
    };

    expect(shown(filter, renamed)).toEqual(expected);
  });

  it('leaves out an empty group and a section without any group', () => {
    const empty = field({ from: { tags: ['boats'] }, hideEmpty: true });
    const filled = field({ id: 'arms', from: { tags: ['arms'] }, hideEmpty: true });
    const sheet: NonNullable<PluginPack['sheet']> = {
      sections: [
        { id: 'empty', label: { en: 'Empty' }, fields: [empty] },
        { id: 'filled', label: { en: 'Filled' }, fields: [empty, filled] },
      ],
    };

    expect(hasContent(empty, content)).toBe(false);
    expect(shownFields([empty, filled], content)).toEqual([filled]);
    expect(sheetLayout(sheet, content).others.map(({ id }) => id)).toEqual(['filled']);
  });
});
