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

export function memberFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    userId: 'user-1',
    displayName: 'Mira Stone' as string | null,
    email: 'mira@example.com' as string | null,
    role: 'GAME_MASTER',
    isViewer: true,
    ...overrides,
  };
}

export function membershipFixture(
  kind: 'Campaign' | 'World',
  {
    members = [memberFixture({ role: kind === 'Campaign' ? 'GAME_MASTER' : 'OWNER' })],
    invitations = [],
    viewerCanManage = true,
  }: {
    members?: ReturnType<typeof memberFixture>[];
    invitations?: Record<string, unknown>[];
    viewerCanManage?: boolean;
  } = {},
) {
  return {
    __typename: `${kind}Membership`,
    viewerCanManage,
    members: members.map((member) => ({ __typename: `${kind}Member`, ...member })),
    invitations: invitations.map((invitation) => ({
      __typename: `${kind}Invitation`,
      invitationId: 'invitation-1',
      token: 'token-1',
      name: null,
      email: null,
      invitedAt: '2026-12-01T09:00:00Z',
      ...(kind === 'Campaign' ? { role: 'PLAYER' } : {}),
      ...invitation,
    })),
  };
}

export function invitationFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Invitation',
    token: 'token-1',
    kind: 'CAMPAIGN',
    campaignId: 'campaign-1' as string | null,
    worldId: null as string | null,
    targetName: 'The Sunken Crown',
    role: 'PLAYER' as string | null,
    invitedBy: 'Hanna' as string | null,
    viewerIsMember: false,
    ...overrides,
  };
}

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
    membership: membershipFixture('World'),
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
    membership: membershipFixture('Campaign'),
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

type MutationHandler = (name: string, variables: Record<string, unknown>) => Record<string, unknown> | undefined;

export type FixtureApiOptions = {
  worlds?: WorldFixture[];
  campaigns?: CampaignFixture[];
  articles?: ArticleFixture[];
  invitations?: ReturnType<typeof invitationFixture>[];
  knownPeople?: { userId: string; displayName: string }[];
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
  invitations = [],
  knownPeople = [],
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

    return {
      data: {
        apiVersion: '1.2.3',
        myCampaigns: campaigns,
        myWorlds: worlds,
        ruleSystems: ruleSystemsFixture,
        myInvitations: invitations.filter((invitation) => !invitation.viewerIsMember),
        invitation: invitations.find((invitation) => invitation.token === variables.token) ?? null,
        knownPeople: knownPeople.map((person) => ({ __typename: 'KnownPerson', ...person })),
        campaign: campaign ? { ...campaign, articles: secrets, worldArticles: wiki } : null,
        world: world ? { ...world, campaigns: campaignsOf(world.id), articles: wiki } : null,
        node: articles.find((article) => article.id === id) ?? null,
      },
    } as GraphQLResponse;
  });
}
