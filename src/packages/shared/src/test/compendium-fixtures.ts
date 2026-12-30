export type EntryFixture = ReturnType<typeof entryFixture>;

type RelationFixture = ReturnType<typeof relationFixture>;

export function relationFixture(
  key: string,
  label: string,
  values: readonly (string | { label: string; entryId: string })[],
  overrides: { facet?: string | null; totalCount?: number; list?: { type: string; facet: string; value: string } } = {},
) {
  const list = overrides.list ? { __typename: 'EntryRelationList', ...overrides.list } : null;

  return {
    __typename: 'EntryRelation',
    key,
    facet: overrides.facet === undefined ? key : overrides.facet,
    label,
    values: values.map((value) => ({
      __typename: 'EntryRelationValue',
      ...(typeof value === 'string' ? { label: value, entryId: null } : value),
    })),
    totalCount: overrides.totalCount ?? values.length,
    list,
  };
}

export function entryFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'CompendiumEntry',
    id: 'dnd-2024:spell:ember-dart',
    replacedIds: [] as string[],
    systemId: 'dnd-2024',
    type: 'spell',
    name: 'Ember Dart',
    description: 'You hurl a mote of fire.' as string | null,
    language: 'en',
    summary: null as string | null,
    summaryLanguage: null as string | null,
    restricted: false,
    removed: false,
    textSource: 'sample-srd' as string | null,
    sources: [{ __typename: 'CompendiumEntrySource', source: 'sample-srd', kind: 'srd', page: null as number | null }],
    imageId: null as string | null,
    imageCampaignId: null as string | null,
    imageUrl: null as string | null,
    imageAlt: null as string | null,
    imageCredit: null as string | null,
    data: JSON.stringify({ level: 0, school: 'evocation', range: '60 ft' }) as string | null,
    view: null as string | null,
    theme: null as string | null,
    typeDefinition: null as string | null,
    rolls: null as string | null,
    rollTable: null as string | null,
    tags: [] as string[],
    choices: null as string | null,
    grants: null as string | null,
    progression: null as string | null,
    prerequisites: null as string | null,
    params: null as string | null,
    capacity: null as string | null,
    facets: [
      { __typename: 'EntryFacet', key: 'level', label: 'Level', values: ['Cantrip'] },
      { __typename: 'EntryFacet', key: 'school', label: 'School', values: ['Evocation'] },
    ],
    rarity: null as { __typename: string; level: number; name: string } | null,
    relations: [] as RelationFixture[],
    unlisted: false,
    completion: null as unknown,
    resolvedRolls: [] as unknown[],
    ...overrides,
  };
}

export const emberDart = entryFixture({
  rolls: JSON.stringify([
    {
      id: 'attack',
      type: 'attack',
      stat: 'spellAttack',
      damage: [{ id: 'fire', type: 'damage', dice: '1d10', damageType: 'fire' }],
    },
  ]),
  resolvedRolls: [
    {
      __typename: 'ResolvedRoll',
      type: 'attack',
      label: null,
      dice: '1d20',
      text: '1d20',
      circumstance: null,
      damage: [{ __typename: 'ResolvedRoll', type: 'damage', label: null, dice: '1d10', text: '1d10 Fire' }],
    },
  ],
});

export const frostVeil = entryFixture({
  id: 'dnd-2024:spell:frost-veil',
  name: 'Frost Veil',
  description: 'A veil of frost.',
  data: JSON.stringify({ level: 1, school: 'abjuration', concentration: true }),
  facets: [
    { __typename: 'EntryFacet', key: 'level', label: 'Level', values: ['Level 1'] },
    { __typename: 'EntryFacet', key: 'school', label: 'School', values: ['Abjuration'] },
  ],
});

export const tideRing = entryFixture({
  id: 'dnd-2024:magic-item:tide-ring',
  type: 'magic-item',
  name: 'Tide Ring',
  description: 'It hums with the sea.',
  data: JSON.stringify({ rarity: 'rare' }),
  facets: [],
  rarity: { __typename: 'EntryRarity', level: 3, name: 'Rare' },
});

export const caveToad = entryFixture({
  id: 'dnd-2024:monster:cave-toad',
  type: 'monster',
  name: 'Cave Toad',
  description: [
    'Small Beast, Unaligned',
    '**AC** 11 **Initiative** +1 (11)',
    '**HP** 9 (2d6 + 2)',
    '| Ability | Score |\n|---|---|\n| Str | 12 |',
    '**Senses** Darkvision 60 ft.',
    '### Actions',
    '***Bite.*** The toad bites. See [Ember Dart](entry:dnd-2024:spell:ember-dart).',
  ].join('\n\n'),
  data: JSON.stringify({ ac: 11, hp: 9, cr: 0.25, abilities: { str: { score: 12, mod: 1, save: 1 } } }),
  facets: [{ __typename: 'EntryFacet', key: 'cr', label: 'Challenge rating', values: ['1/4'] }],
});

export const lockedEntry = entryFixture({
  id: 'dnd-2024:monster:deep-toad',
  type: 'monster',
  name: 'Deep Toad',
  description: null,
  restricted: true,
  textSource: null,
  sources: [],
  data: null,
  facets: [],
});

export const rulePluginFixture = {
  __typename: 'RulePlugin',
  id: 'dnd-2024@1.0.0',
  systemId: 'dnd-2024',
  version: '1.0.0',
  manifest: '{"id":"dnd-2024","version":"1.0.0"}',
  script: 'definePlugin({});',
  pack: '{"entries":[]}',
  packValues: '{}',
  theme: null,
  replacedEntries: [] as { __typename: 'EntryReplacement'; from: string; to: string }[],
};

function facetValues(entry: EntryFixture, key: string): string[] {
  return entry.facets.filter((facet) => facet.key === key).flatMap((facet) => facet.values);
}

type FacetInput = { key: string; values: string[] };

export function compendiumQueries(entries: readonly EntryFixture[]) {
  const open = entries.filter((entry) => !entry.restricted);

  return (_name: string, variables: Record<string, unknown>) => {
    const search = ((variables.search as string | null) ?? '').toLowerCase();
    const types = variables.types as string[] | null | undefined;
    const facets = (variables.facets as FacetInput[] | null) ?? [];
    const ids = (variables.ids as string[] | undefined) ?? [];
    // The server leaves unlisted entries out only while nothing narrows the list.
    const hidesUnlisted = variables.hideUnlisted === true && !search && facets.length === 0;
    const hits = open
      .filter((entry) => !hidesUnlisted || !entry.unlisted)
      .filter((entry) => entry.name.toLowerCase().includes(search))
      .filter((entry) => !types?.length || types.includes(entry.type))
      .filter((entry) =>
        facets.every(({ key, values }) => values.some((value) => facetValues(entry, key).includes(value))),
      );
    const start = variables.cursor ? Number(variables.cursor) + 1 : 0;
    const end = start + ((variables.count as number | undefined) ?? 50);
    const ofType = open.filter((entry) => entry.type === variables.type);

    return {
      compendiumEntriesByIds: entries.filter((entry) =>
        [entry.id, ...entry.replacedIds].some((id) => ids.includes(id)),
      ),
      compendiumEntries: {
        __typename: 'CompendiumEntriesConnection',
        totalCount: hits.length,
        edges: hits.slice(start, end).map((node, index) => ({ cursor: String(start + index), node })),
        pageInfo: { __typename: 'PageInfo', endCursor: String(end - 1), hasNextPage: end < hits.length },
      },
      compendiumFilters: {
        __typename: 'CompendiumFilters',
        types: [...new Set(open.map((entry) => entry.type))].sort().map((type) => ({
          __typename: 'CompendiumType',
          type,
          count: open.filter((entry) => entry.type === type).length,
          listedCount: open.filter((entry) => entry.type === type && !entry.unlisted).length,
          typeDefinition: open.find((entry) => entry.type === type)!.typeDefinition,
        })),
        facets: [...new Set(ofType.flatMap((entry) => entry.facets.map((facet) => facet.key)))].map((key) => ({
          __typename: 'CompendiumFacet',
          key,
          label: ofType.flatMap((entry) => entry.facets).find((facet) => facet.key === key)!.label,
          isMain: ofType.some((entry) => entry.relations.find((relation) => relation.facet)?.facet === key),
          values: [...new Set(ofType.flatMap((entry) => facetValues(entry, key)))].map((value) => ({
            __typename: 'CompendiumFacetValue',
            value,
            label: value,
            count: ofType.filter((entry) => facetValues(entry, key).includes(value)).length,
          })),
        })),
      },
    };
  };
}
