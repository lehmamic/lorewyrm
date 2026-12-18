export type SmokeGraphQLRequest = { query?: string; variables?: Record<string, unknown> };

export type SmokeGraphQLResponse = { data: Record<string, unknown> } | { errors: { message: string }[] };

export type SmokeRuleSystem = { id: string; name: string; status: string; officialSettings: string[] };

export type SmokeGraphQLSeed = { ruleSystems: SmokeRuleSystem[] };

export type SmokeRecordedMutation = { name: string; variables: Record<string, unknown> };

export type SmokeGraphQLStore = {
  resolve: (request: SmokeGraphQLRequest) => SmokeGraphQLResponse;
  mutations: SmokeRecordedMutation[];
  unexpected: string[];
};

type Appearance = { color: string; coverImageId: string | null };
type WorldInput = {
  kind: string;
  name?: string | null;
  ruleSystemId?: string | null;
  settingName?: string | null;
  description?: string | null;
  appearance: Appearance;
};
type CampaignInput = {
  worldId?: string | null;
  newWorld?: WorldInput | null;
  kind: string;
  name: string;
  pitch?: string | null;
  ruleSystemId: string;
  startLevel: number;
  party: { name?: string | null; plannedPlayers: string[] };
  rhythm: { kind: string; slots: { day: string; time: string; weeks: string[] }[] };
  appearance: Appearance;
};
type World = Record<string, unknown> & { id: string; name: string; kind: string; appearance: unknown };
type Campaign = Record<string, unknown> & { id: string; world: Record<string, unknown> & { worldId: string } };

export function createSmokeGraphQLStore(seed: SmokeGraphQLSeed): SmokeGraphQLStore {
  const worlds: World[] = [];
  const campaigns: Campaign[] = [];
  const mutations: SmokeRecordedMutation[] = [];
  const unexpected: string[] = [];

  const ruleSystems = seed.ruleSystems.map((system) => ({ __typename: 'RuleSystem', ...system }));
  const ruleSystemRef = (id: string | null | undefined) => {
    const system = ruleSystems.find((candidate) => candidate.id === id);
    return system ? { __typename: 'RuleSystem', id: system.id, name: system.name } : null;
  };
  const toAppearance = (input: Appearance) => ({
    __typename: 'Appearance',
    color: input.color,
    coverImageId: input.coverImageId ?? null,
  });

  const membership = (kind: string, role: string) => ({
    __typename: `${kind}Membership`,
    viewerCanManage: true,
    members: [
      {
        __typename: `${kind}Member`,
        userId: 'smoke-user-id',
        displayName: 'Smoke Test',
        email: 'smoke@example.com',
        role,
        isViewer: true,
      },
    ],
    invitations: [],
  });

  const createWorld = (input: WorldInput): World => {
    const ruleSystem = input.kind === 'OWN' ? null : ruleSystemRef(input.ruleSystemId);
    const world: World = {
      __typename: 'World',
      id: `smoke-world-${worlds.length + 1}`,
      name: input.kind === 'OWN' ? (input.name ?? '') : (input.settingName ?? ''),
      kind: input.kind,
      settingName: input.kind === 'OWN' ? null : (input.settingName ?? null),
      description: input.description ?? null,
      settingNotes: null,
      viewerRole: 'OWNER',
      viewerCanEdit: true,
      viewerCanDelete: true,
      ruleSystem,
      appearance: toAppearance(input.appearance),
      membership: membership('World', 'OWNER'),
    };
    worlds.push(world);
    return world;
  };

  const createCampaign = (input: CampaignInput): Campaign | string => {
    const world = input.newWorld ? createWorld(input.newWorld) : worlds.find((w) => w.id === input.worldId);
    const ruleSystem = ruleSystemRef(input.ruleSystemId);

    if (!world) {
      return `unknown world ${String(input.worldId)}`;
    }
    if (!ruleSystem) {
      return `unknown rule system ${input.ruleSystemId}`;
    }

    const campaign: Campaign = {
      __typename: 'Campaign',
      id: `smoke-campaign-${campaigns.length + 1}`,
      name: input.name,
      kind: input.kind,
      pitch: input.pitch ?? null,
      startLevel: input.startLevel,
      viewerRole: 'GAME_MASTER',
      viewerCanEdit: true,
      viewerCanDelete: true,
      world: {
        __typename: 'WorldSummary',
        worldId: world.id,
        name: world.name,
        kind: world.kind,
        appearance: world.appearance,
        viewerCanView: true,
      },
      ruleSystem,
      ruleSystemMajor: 1,
      party: {
        __typename: 'Party',
        name: input.party.name ?? null,
        plannedPlayers: input.party.plannedPlayers,
      },
      rhythm: {
        __typename: 'Rhythm',
        kind: input.rhythm.kind,
        slots: input.rhythm.slots.map((slot) => ({ __typename: 'RhythmSlot', ...slot })),
      },
      appearance: toAppearance(input.appearance),
      membership: membership('Campaign', 'GAME_MASTER'),
      rulePlugin: null,
      characters: [],
    };
    campaigns.push(campaign);
    return campaign;
  };

  const withCampaigns = (world: World) => ({
    ...world,
    campaigns: campaigns.filter((campaign) => campaign.world.worldId === world.id),
  });

  const fail = (message: string): SmokeGraphQLResponse => {
    unexpected.push(message);
    return { errors: [{ message }] };
  };

  const resolve = (request: SmokeGraphQLRequest): SmokeGraphQLResponse => {
    const query = request.query ?? '';
    const variables = request.variables ?? {};
    const operation = /(query|mutation|subscription)\s+(\w+)/.exec(query);

    if (operation?.[1] === 'query') {
      const world = worlds.find((candidate) => candidate.id === variables.id);
      const campaign = campaigns.find((candidate) => candidate.id === variables.id);
      return {
        data: {
          apiVersion: '1.0.0',
          myWorlds: worlds.map(withCampaigns),
          myCampaigns: campaigns,
          ruleSystems,
          myInvitations: [],
          invitation: null,
          knownPeople: [],
          world: world ? withCampaigns(world) : null,
          campaign: campaign ?? null,
        },
      };
    }

    if (operation?.[1] === 'mutation' && /\bcreateWorld\s*\(/.test(query)) {
      mutations.push({ name: 'createWorld', variables });
      const world = createWorld(variables.world as WorldInput);
      return { data: { createWorld: { __typename: 'CreateWorldPayload', world, errors: null } } };
    }

    if (operation?.[1] === 'mutation' && /\bcreateCampaign\s*\(/.test(query)) {
      mutations.push({ name: 'createCampaign', variables });
      const campaign = createCampaign(variables.input as CampaignInput);
      if (typeof campaign === 'string') {
        return fail(`createCampaign failed: ${campaign}`);
      }
      return { data: { createCampaign: { __typename: 'CreateCampaignPayload', campaign, errors: null } } };
    }

    return fail(`Unexpected GraphQL call: ${operation?.[2] ?? 'anonymous'}`);
  };

  return { resolve, mutations, unexpected };
}
