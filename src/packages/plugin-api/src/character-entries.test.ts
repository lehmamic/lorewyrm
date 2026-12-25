import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { characterEntryIds, matchesFilter, openChoices, traceEntries } from './character-entries.ts';
import type { CharacterDraft, Entry, EntryFilter } from './v1/schema-types.ts';

type FilterCase = { name: string; entry: Omit<Entry, 'name'>; filter: EntryFilter; matches: boolean };

const filterCases = JSON.parse(
  readFileSync(new URL('../fixtures/entry-filter-cases.json', import.meta.url), 'utf8'),
) as FilterCase[];

const entries: Entry[] = [
  {
    id: 'x:class:knight',
    type: 'class',
    name: { en: 'Knight' },
    choices: [
      { id: 'late', type: 'pick', level: 5, count: 1, from: { types: ['feat'] } },
      {
        id: 'kit',
        type: 'pick',
        count: 1,
        options: [
          {
            id: 'a',
            grants: [
              { type: 'entry', entry: 'x:item:sword' },
              { type: 'choice', choice: { id: 'colour', type: 'pick', count: 1, options: [{ id: 'red' }] } },
            ],
          },
          { id: 'b', grants: [{ type: 'entry', entry: 'x:item:bow' }] },
        ],
      },
    ],
    grants: [{ type: 'entry', entry: 'x:feat:brave' }],
    progression: {
      track: 'level',
      steps: [
        { at: 1, choices: [{ id: 'skills', type: 'pick', count: 1, from: { types: ['skill'] } }] },
        { at: 2, grants: [{ type: 'entry', entry: 'x:feat:charge' }] },
      ],
    },
  },
  { id: 'x:feat:brave', type: 'feat', name: { en: 'Brave' }, grants: [{ type: 'entry', entry: 'x:feat:calm' }] },
  {
    id: 'x:path:shadow',
    type: 'path',
    name: { en: 'Shadow' },
    progression: {
      track: 'rank',
      steps: [{ at: 2, choices: [{ id: 'trick', type: 'pick', count: 1, from: { types: ['feat'] } }] }],
    },
  },
];
const find = (id: string) => entries.find((entry) => entry.id === id) ?? null;

function knight(overrides: Partial<CharacterDraft> = {}): CharacterDraft {
  return { systemId: 'x', level: 1, values: {}, choices: {}, entries: [{ id: 'x:class:knight' }], ...overrides };
}

describe('matchesFilter', () => {
  const spark: Entry = { id: 'x:spell:spark', type: 'spell', name: { en: 'Spark' }, tags: ['mage', 'level-1'] };

  it('needs every tag, one of anyTags and one of the types and ids', () => {
    expect(matchesFilter(spark, undefined)).toBe(true);
    expect(matchesFilter(spark, { types: ['spell'], tags: ['mage'], anyTags: ['level-1', 'level-2'] })).toBe(true);
    expect(matchesFilter(spark, { tags: ['mage', 'level-2'] })).toBe(false);
    expect(matchesFilter(spark, { anyTags: ['level-2', 'level-3'] })).toBe(false);
    expect(matchesFilter(spark, { types: ['feat'] })).toBe(false);
    expect(matchesFilter(spark, { ids: ['x:spell:other'] })).toBe(false);
    expect(matchesFilter(spark, { types: ['spell'], exceptIds: ['x:spell:spark'] })).toBe(false);
    expect(matchesFilter(spark, { types: ['spell'], exceptIds: ['x:spell:other'] })).toBe(true);
  });

  it.each(filterCases.map((filterCase) => [filterCase.name, filterCase] as const))(
    'reads the shared case of %s',
    (_, filterCase) => {
      expect(matchesFilter({ ...filterCase.entry, name: {} }, filterCase.filter)).toBe(filterCase.matches);
    },
  );

  it('matches no tag filter without tags', () => {
    expect(matchesFilter({ ...spark, tags: undefined }, { anyTags: ['level-1'] })).toBe(false);
  });
});

describe('openChoices', () => {
  it('lists the choices of the reached level', () => {
    expect(openChoices(knight(), find).map((open) => open.key)).toEqual([
      'x:class:knight#kit',
      'x:class:knight#skills',
    ]);
    expect(openChoices(knight({ level: 5 }), find).map((open) => open.key)).toContain('x:class:knight#late');
  });

  it('adds the choice a chosen option grants', () => {
    const character = knight({ choices: { 'x:class:knight#kit': { options: ['a'] } } });

    expect(openChoices(character, find).map((open) => open.key)).toContain('x:class:knight#colour');
  });

  it('reads another track from the values and skips an unknown entry', () => {
    const character = knight({ entries: [{ id: 'x:path:shadow' }, { id: 'x:item:unknown' }] });

    expect(openChoices(character, find)).toEqual([]);
    expect(openChoices({ ...character, values: { rank: 2 } }, find).map((open) => open.key)).toEqual([
      'x:path:shadow#trick',
    ]);
  });
});

describe('characterEntryIds', () => {
  it('collects owned, granted and picked entries once', () => {
    const character = knight({
      level: 2,
      entries: [{ id: 'x:class:knight', children: [{ id: 'x:item:crest' }] }, { id: 'x:feat:brave' }],
      choices: {
        'x:class:knight#kit': { options: ['a'] },
        'x:class:knight#skills': { entries: ['x:skill:ride'] },
        'create#extra': { entries: ['x:item:map'] },
      },
    });

    expect(characterEntryIds(character, find).sort()).toEqual([
      'x:class:knight',
      'x:feat:brave',
      'x:feat:calm',
      'x:feat:charge',
      'x:item:crest',
      'x:item:map',
      'x:item:sword',
      'x:skill:ride',
    ]);
  });

  it('collects the entries picked in an earlier level up', () => {
    const character = knight({
      entries: [],
      choices: { 'level-up@1#talent': { entries: ['x:skill:ride'] }, 'level-up#talent': { entries: ['x:skill:swim'] } },
    });

    expect(characterEntryIds(character, find)).toEqual(['x:skill:ride', 'x:skill:swim']);
  });

  it('ignores picks of an entry the character no longer has', () => {
    const character = knight({ entries: [], choices: { 'x:class:knight#skills': { entries: ['x:skill:ride'] } } });

    expect(characterEntryIds(character, find)).toEqual([]);
  });
});

describe('traceEntries', () => {
  it('tells where each entry comes from, also when it comes twice', () => {
    const character = knight({
      entries: [{ id: 'x:class:knight' }, { id: 'x:item:sword', as: 'equipped' }],
      choices: { 'x:class:knight#kit': { options: ['a'] }, 'create#extra': { entries: ['x:item:map'] } },
    });

    const traced = new Map(traceEntries(character, find).map((entry) => [entry.id, entry.sources]));

    expect(traced.get('x:item:sword')).toEqual([
      { from: 'owned', root: 'x:item:sword', role: 'equipped' },
      { from: 'x:class:knight', root: 'x:class:knight' },
    ]);
    expect(traced.get('x:feat:calm')).toEqual([{ from: 'x:feat:brave', root: 'x:class:knight' }]);
    expect(traced.get('x:item:map')).toEqual([{ from: 'create#extra', root: 'create#extra' }]);
  });
});

describe('additions', () => {
  const added: Entry[] = [
    {
      id: 'x:keepsake:horn',
      type: 'keepsake',
      name: { en: 'Horn' },
      grants: [{ type: 'entry', entry: 'x:keepsake:strap', as: 'carried' }],
      choices: [{ id: 'note', type: 'pick', count: 1, options: [{ id: 'low' }] }],
    },
    { id: 'x:keepsake:strap', type: 'keepsake', name: { en: 'Strap' } },
  ];
  const character: CharacterDraft = {
    systemId: 'x',
    values: {},
    choices: {},
    entries: [],
    additions: [{ id: 'x:keepsake:horn', as: 'carried' }],
  };
  const find = (id: string) => added.find((entry) => entry.id === id) ?? null;

  it('are entries of their own source with what they grant', () => {
    expect(traceEntries(character, find).map(({ id, sources }) => ({ id, sources }))).toEqual([
      { id: 'x:keepsake:horn', sources: [{ from: 'added', root: 'x:keepsake:horn', role: 'carried' }] },
      { id: 'x:keepsake:strap', sources: [{ from: 'x:keepsake:horn', root: 'x:keepsake:horn', role: 'carried' }] },
    ]);
  });

  it('open no choices', () => {
    expect(openChoices(character, find)).toEqual([]);
  });
});
