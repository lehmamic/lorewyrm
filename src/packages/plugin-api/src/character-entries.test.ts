import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { characterEntryIds, openChoices, traceEntries } from './character-entries.ts';
import { matchesFilter } from './entry-filter.ts';
import { entryLevelsOf } from './entry-levels.ts';
import type { CharacterDraft, Entry, EntryFilter, Workflow } from './v1/schema-types.ts';

type FilterCase = { name: string; entry: Omit<Entry, 'name'>; filter: EntryFilter; matches: boolean };

const filterCases = JSON.parse(
  readFileSync(new URL('../fixtures/entry-filter-cases.json', import.meta.url), 'utf8'),
) as FilterCase[];

type OpenChoiceCase = { name: string; entry: Entry; character: Partial<CharacterDraft>; expected: string[] };

const openChoiceCases = JSON.parse(
  readFileSync(new URL('../fixtures/open-choice-cases.json', import.meta.url), 'utf8'),
) as OpenChoiceCase[];

type TraceCase = {
  name: string;
  entries: Entry[];
  workflows?: Workflow[];
  character: CharacterDraft;
  expected: { id: string; known: boolean; level: number; sources: object[]; choices: string[] }[];
  openChoices?: string[];
};

const traceCases = JSON.parse(
  readFileSync(new URL('../fixtures/trace-cases.json', import.meta.url), 'utf8'),
) as TraceCase[];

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

  it.each(openChoiceCases.map((openCase) => [openCase.name, openCase] as const))(
    'gives the shared case: %s',
    (_, { entry, character, expected }) => {
      const owner: CharacterDraft = {
        systemId: 'vale',
        values: {},
        choices: {},
        ...character,
        entries: [{ id: entry.id }],
      };

      expect(openChoices(owner, () => entry).map((open) => open.key)).toEqual(expected);
    },
  );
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

describe('the step an entry comes from', () => {
  const name = { en: 'Name' };
  const entries: Entry[] = [
    {
      id: 'x:crew:a',
      type: 'crew',
      name,
      grants: [{ type: 'entry', entry: 'x:feature:plain' }],
      progression: {
        track: 'level',
        steps: [
          {
            at: 2,
            grants: [{ type: 'entry', entry: 'x:feature:later' }],
            choices: [
              {
                id: 'knack',
                type: 'pick',
                count: 1,
                options: [{ id: 'oar', grants: [{ type: 'entry', entry: 'x:feature:opened' }] }],
              },
              { id: 'trade', type: 'pick', count: 1, from: { types: ['feature'] } },
            ],
          },
        ],
      },
    },
  ];

  it('names track and level for what a step of the progression gives, also through its choices', () => {
    const character: CharacterDraft = {
      systemId: 'x',
      level: 3,
      values: {},
      entries: [{ id: 'x:crew:a' }],
      choices: {
        'x:crew:a#knack': { options: ['oar'] },
        'x:crew:a#trade': { entries: ['x:feature:picked'] },
      },
    };

    const steps = traceEntries(character, (id) => entries.find((entry) => entry.id === id) ?? null).map(
      ({ id, sources }) => [id, sources[0]!.step],
    );

    const second = { track: 'level', at: 2 };
    expect(Object.fromEntries(steps)).toEqual({
      'x:crew:a': undefined,
      'x:feature:plain': undefined,
      'x:feature:later': second,
      'x:feature:opened': second,
      'x:feature:picked': second,
    });
  });
});

describe('traceEntries of the shared cases', () => {
  it.each(traceCases)('$name', ({ entries: known, workflows, character, expected, openChoices: open }) => {
    const find = (id: string) => known.find((entry) => entry.id === id || entry.replaces?.includes(id)) ?? null;
    const levels = entryLevelsOf({ workflows });
    const traced = traceEntries(character, find, levels);

    expect(
      traced.map(({ id, entry, level, sources, choices }) => ({
        id,
        known: entry !== null,
        level,
        sources: sources.map(({ from, root, role, pick }) => ({
          from,
          root,
          ...(role !== undefined && { role }),
          ...(pick !== undefined && { pick }),
        })),
        choices: choices.map(({ key }) => key),
      })),
    ).toEqual(expected);
    if (open) {
      expect(openChoices(character, find, levels).map(({ key }) => key)).toEqual(open);
    }
  });
});
