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

type MutationHandler = (name: string, variables: Record<string, unknown>) => Record<string, unknown> | undefined;

export type FixtureApiOptions = {
  worlds?: WorldFixture[];
  campaigns?: CampaignFixture[];
  onMutation?: MutationHandler;
};

function operationName(query: string): { kind: string; name: string } {
  const match = /^\s*(query|mutation)\s+(\w+)/.exec(query);

  return { kind: match?.[1] ?? 'query', name: match?.[2] ?? '' };
}

export function createFixtureApi({ worlds = [], campaigns = [], onMutation }: FixtureApiOptions = {}) {
  return vi.fn<FetchGraphQL>(async ({ query, variables }: GraphQLRequest): Promise<GraphQLResponse> => {
    const { kind, name } = operationName(query);

    if (kind === 'mutation') {
      return { data: onMutation?.(name, variables) ?? {} } as GraphQLResponse;
    }

    const id = variables.id as string | undefined;
    const world = worlds.find((candidate) => candidate.id === id);
    const campaignsOf = (worldId: string) => campaigns.filter((campaign) => campaign.world.worldId === worldId);

    return {
      data: {
        apiVersion: '1.2.3',
        myCampaigns: campaigns,
        myWorlds: worlds,
        ruleSystems: ruleSystemsFixture,
        campaign: campaigns.find((candidate) => candidate.id === id) ?? null,
        world: world ? { ...world, campaigns: campaignsOf(world.id) } : null,
      },
    } as GraphQLResponse;
  });
}
