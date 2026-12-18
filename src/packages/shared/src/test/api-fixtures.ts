import type { GraphQLResponse } from 'relay-runtime';
import { vi } from 'vitest';

import type { FetchGraphQL, GraphQLRequest } from '../relay/create-relay-environment';

const appearance = (color = 'INDIGO', coverImageId: string | null = null) => ({
  __typename: 'Appearance',
  color,
  coverImageId,
});

export const ruleSystemsFixture = [
  {
    __typename: 'RuleSystem',
    id: 'dnd-2024',
    name: 'D&D 2024',
    status: 'ACTIVE',
    officialSettings: ['Forgotten Realms', 'Eberron'],
  },
  { __typename: 'RuleSystem', id: 'mausritter', name: 'Mausritter', status: 'PLANNED', officialSettings: [] },
];

export type WorldFixture = ReturnType<typeof worldFixture>;
export type CampaignFixture = ReturnType<typeof campaignFixture>;

export function worldFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'World',
    id: 'world-1',
    name: 'Aerthos',
    kind: 'OWN',
    settingName: null,
    description: 'A shattered continent.',
    settingNotes: null,
    viewerRole: 'OWNER',
    viewerCanEdit: true,
    viewerCanDelete: true,
    ruleSystem: null as null | { __typename: string; id: string; name: string },
    appearance: appearance('EMERALD'),
    ...overrides,
  };
}

export function campaignFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Campaign',
    id: 'campaign-1',
    name: 'The Sunken Crown',
    kind: 'CAMPAIGN',
    pitch: null as string | null,
    startLevel: 1,
    viewerRole: 'GAME_MASTER',
    viewerCanEdit: true,
    viewerCanDelete: true,
    world: {
      __typename: 'WorldSummary',
      worldId: 'world-1',
      name: 'Aerthos',
      kind: 'OWN',
      appearance: appearance('EMERALD'),
      viewerCanView: true,
    },
    ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'D&D 2024' },
    party: { __typename: 'Party', name: null as string | null, plannedPlayers: [] as string[] },
    rhythm: { __typename: 'Rhythm', kind: 'BY_ARRANGEMENT', slots: [] as unknown[] },
    appearance: appearance('INDIGO'),
    ...overrides,
  };
}

export type ArticleFixture = ReturnType<typeof articleFixture>;

export function articleFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Article',
    id: 'article-1',
    name: 'Port Lantern',
    category: 'SETTLEMENT',
    parentId: null as string | null,
    order: null as number | null,
    status: 'DRAFT',
    summary: null as string | null,
    content: null as string | null,
    viewerCanEdit: true,
    isCampaignArticle: false,
    references: [] as unknown[],
    ...overrides,
  };
}

function articleSummary(article: ArticleFixture) {
  return {
    __typename: 'ArticleSummary',
    articleId: article.id,
    parentId: article.parentId,
    name: article.name,
    category: article.category,
    order: article.order,
    status: article.status,
    summary: article.summary,
    isCampaignArticle: article.isCampaignArticle,
  };
}

export type CompendiumEntryFixture = ReturnType<typeof compendiumEntryFixture>;

export function compendiumEntryFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'CompendiumEntry',
    id: 'monster:bandit',
    name: 'Bandit',
    type: 'monster',
    description: 'A **rough** outlaw.' as string | null,
    restricted: false,
    removed: false,
    sources: [{ __typename: 'CompendiumEntrySource', source: 'SRD 5.2', page: 344 as number | null }],
    ...overrides,
  };
}

type MutationHandler = (name: string, variables: Record<string, unknown>) => Record<string, unknown> | undefined;

export type FixtureApiOptions = {
  worlds?: WorldFixture[];
  campaigns?: CampaignFixture[];
  articles?: ArticleFixture[];
  compendium?: CompendiumEntryFixture[];
  onMutation?: MutationHandler;
};

function operationName(query: string): { kind: string; name: string } {
  const match = /^\s*(query|mutation)\s+(\w+)/.exec(query);

  return { kind: match?.[1] ?? 'query', name: match?.[2] ?? '' };
}

export function createFixtureApi({
  worlds = [],
  campaigns = [],
  articles = [],
  compendium = [],
  onMutation,
}: FixtureApiOptions = {}) {
  return vi.fn<FetchGraphQL>(async ({ query, variables }: GraphQLRequest): Promise<GraphQLResponse> => {
    const { kind, name } = operationName(query);

    if (kind === 'mutation') {
      return { data: onMutation?.(name, variables) ?? {} } as GraphQLResponse;
    }

    const id = variables.id as string | undefined;
    const world = worlds.find((candidate) => candidate.id === id);
    const campaignsOf = (worldId: string) => campaigns.filter((campaign) => campaign.world.worldId === worldId);
    const campaign = campaigns.find((candidate) => candidate.id === id);
    const wiki = articles.filter((article) => !article.isCampaignArticle).map(articleSummary);
    const secrets = articles.filter((article) => article.isCampaignArticle).map(articleSummary);

    const findEntries = (search: unknown) =>
      compendium.filter((entry) => entry.name.toLowerCase().includes(String(search).toLowerCase()));

    return {
      data: {
        apiVersion: '1.2.3',
        myCampaigns: campaigns.map((candidate) => ({ ...candidate, articles: secrets })),
        myWorlds: worlds.map((candidate) => ({ ...candidate, articles: wiki })),
        ruleSystems: ruleSystemsFixture,
        campaign: campaign ? { ...campaign, articles: secrets, worldArticles: wiki } : null,
        world: world ? { ...world, campaigns: campaignsOf(world.id), articles: wiki } : null,
        node: [...articles, ...campaigns, ...worlds].find((candidate) => candidate.id === id) ?? null,
        compendiumEntries: { __typename: 'CompendiumEntriesConnection', nodes: findEntries(variables.search) },
        compendiumEntriesByIds: compendium.filter((entry) =>
          (variables.ids as string[] | undefined)?.includes(entry.id),
        ),
      },
    } as GraphQLResponse;
  });
}
