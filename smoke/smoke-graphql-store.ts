export type SmokeGraphQLRequest = { query?: string; variables?: Record<string, unknown> };

export type SmokeGraphQLResponse = { data: Record<string, unknown> } | { errors: { message: string }[] };

export type SmokeRuleSystem = { id: string; name: string; status: string; officialSettings: string[] };

export type SmokeRulePlugin = { systemId: string; version: string; manifest: string; script: string; pack: string };

export type SmokeCompendiumEntry = {
  id: string;
  systemId: string;
  type: string;
  name: string;
  description: string;
  rolls: { label: string; dice: string; roll: Record<string, unknown> }[];
  isLocked: boolean;
  tags?: string[];
  rules?: Record<string, unknown>;
};

export type SmokeGraphQLSeed = {
  ruleSystems: SmokeRuleSystem[];
  rulePlugins: SmokeRulePlugin[];
  compendium: SmokeCompendiumEntry[];
  campaigns?: SmokeCampaignInput[];
};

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
export type SmokeCampaignInput = {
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
type ArticleVariables = { campaignId?: string | null; name: string; category: string; parentId?: string | null };
type EncounterInput = { campaignId: string; title: string; sceneId?: string | null; sessionId?: string | null };
type CombatantInput = {
  id?: string | null;
  name: string;
  side: string;
  quantity: number;
  entryId?: string | null;
  statblockId?: string | null;
  npcId?: string | null;
  loot?: { entryId?: string | null; text?: string | null }[] | null;
};
type SessionInput = { campaignId: string; title: string; date?: string | null };
type ArticleChange = {
  id: string;
  name: string;
  transitions?: { targetId: string; condition?: string | null }[] | null;
};
type ArticleStatusChange = { id: string; status: string };
type Article = Record<string, unknown> & { id: string; name: string; category: string; parentId: string | null };
type Transition = { condition: string | null; target: { articleId: string } };
type PathStepInput = { id?: string | null; sceneId?: string | null; note?: string | null };
type PathStep = { stepId: string };
type Fighter = Record<string, unknown> & { fighterId: string };
type Fight = Record<string, unknown> & { encounterId: string; fighters: Fighter[] };
type SessionRun = { __typename: string; path: PathStep[]; notes: string; fights: Fight[] };
type Session = Record<string, unknown> & {
  id: string;
  title: string;
  run: SessionRun;
  logs: Record<string, unknown>[];
};
type SessionLogInput = { sessionId: string; kind: string; text?: string | null; secret?: string | null };
type Encounter = Record<string, unknown> & {
  id: string;
  combatants: (CombatantInput & { id: string })[];
  party: { characterId: string; name: string; takesPart: boolean }[];
};
type World = Record<string, unknown> & { id: string; name: string; kind: string; appearance: unknown };
type CharacterInput = {
  id: string;
  ruleSystemId: string;
  campaignId: string;
  stepId: string;
  state: string;
  name: string | null;
  workflowId: string;
  patch: string;
};
type JsonObject = { [key: string]: unknown };
type CharacterCampaign = { __typename: string; campaignId: string; name: unknown; viewerCanOpen: boolean };
type Character = Record<string, unknown> & {
  id: string;
  state: string | null;
  draft: { workflowId: string; stepId: string; state: string } | null;
  currentCampaign: CharacterCampaign | null;
  rulePlugin: { version: string; pack: string } | null;
  play: string | null;
};
type StartPack = {
  values?: Record<string, { default?: number }>;
  workflows?: { id: string; kind?: string; steps: { id: string }[] }[];
};
type Campaign = Record<string, unknown> & {
  id: string;
  name: string;
  sessions: Session[];
  articles: Article[];
  encounters: Encounter[];
  world: Record<string, unknown> & { worldId: string };
};

export function createSmokeGraphQLStore(seed: SmokeGraphQLSeed): SmokeGraphQLStore {
  const worlds: World[] = [];
  const campaigns: Campaign[] = [];
  const characters: Character[] = [];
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

  const rulePluginOf = (systemId: string) => {
    const plugin = seed.rulePlugins.find((candidate) => candidate.systemId === systemId);
    return plugin
      ? { __typename: 'RulePlugin', id: `${plugin.systemId}@${plugin.version}`, replacedEntries: [], ...plugin }
      : null;
  };

  const toEntry = (entry: SmokeCompendiumEntry) => ({
    __typename: 'CompendiumEntry',
    id: entry.id,
    replacedIds: [],
    systemId: entry.systemId,
    type: entry.type,
    name: entry.name,
    description: entry.isLocked ? null : entry.description,
    language: 'en',
    restricted: entry.isLocked,
    removed: false,
    textSource: entry.isLocked ? null : 'smoke-srd',
    sources: [],
    imageId: null,
    imageCampaignId: null,
    imageUrl: null,
    imageAlt: null,
    imageCredit: null,
    data: null,
    view: null,
    choices: null,
    grants: null,
    progression: null,
    prerequisites: null,
    params: null,
    capacity: null,
    ...(entry.isLocked
      ? {}
      : Object.fromEntries(Object.entries(entry.rules ?? {}).map(([key, value]) => [key, JSON.stringify(value)]))),
    tags: entry.isLocked ? [] : (entry.tags ?? []),
    rolls: entry.isLocked ? null : JSON.stringify(entry.rolls.map(({ roll }) => roll)),
    facets: [],
    rarity: null,
    resolvedRolls: entry.isLocked
      ? []
      : entry.rolls.map(({ label, dice, roll }) => ({
          __typename: 'ResolvedRoll',
          type: roll.type,
          label,
          dice,
          text: dice,
          circumstance: null,
          damage: [],
        })),
  });

  const compendiumData = (variables: Record<string, unknown>) => {
    const search = String(variables.search ?? '').toLowerCase();
    const types = (variables.types ?? []) as string[];
    const ids = (variables.ids ?? []) as string[];
    const tags = (variables.tags ?? []) as string[];
    const anyTags = (variables.anyTags ?? []) as string[];
    const has = (entry: SmokeCompendiumEntry, tag: string) => entry.tags?.includes(tag) ?? false;
    const open = seed.compendium.filter((entry) => !entry.isLocked && entry.systemId === variables.systemId);
    const hits = open
      .filter((entry) => entry.name.toLowerCase().includes(search))
      .filter((entry) => types.length === 0 || types.includes(entry.type))
      .filter((entry) => tags.every((tag) => has(entry, tag)))
      .filter((entry) => anyTags.length === 0 || anyTags.some((tag) => has(entry, tag)));

    return {
      compendiumEntries: {
        __typename: 'CompendiumEntriesConnection',
        totalCount: hits.length,
        nodes: hits.map(toEntry),
        edges: hits.map((entry) => ({ __typename: 'CompendiumEntriesEdge', cursor: entry.id, node: toEntry(entry) })),
        pageInfo: { __typename: 'PageInfo', endCursor: null, hasNextPage: false },
      },
      compendiumFilters: {
        __typename: 'CompendiumFilters',
        types: [...new Set(open.map((entry) => entry.type))].map((type) => ({
          __typename: 'CompendiumType',
          type,
          count: open.filter((entry) => entry.type === type).length,
        })),
        facets: [],
      },
      compendiumEntriesByIds: seed.compendium.filter((entry) => ids.includes(entry.id)).map(toEntry),
    };
  };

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
        isInherited: false,
        campaigns: [],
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
      linkTargets: [],
    };
    worlds.push(world);
    return world;
  };

  const createCampaign = (input: SmokeCampaignInput): Campaign | string => {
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
      rulePlugin: rulePluginOf(ruleSystem.id),
      rulePluginNeedsClientUpdate: false,
      pendingRuleSystemUpgrade: null,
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
      characters: [],
      sessions: [],
      articles: [],
      encounters: [],
      freeSessionDates: [],
      sceneTransitions: [],
      statblocks: [],
      linkTargets: [],
      compendiumLinkTargets: seed.compendium
        .filter((entry) => !entry.isLocked && entry.systemId === ruleSystem.id)
        .map(({ id, type, name }) => ({
          __typename: 'CompendiumLinkTarget',
          entryId: id,
          replacedIds: [],
          type,
          name,
        })),
    };
    campaigns.push(campaign);
    return campaign;
  };

  for (const input of seed.campaigns ?? []) {
    createCampaign(input);
  }

  const startCharacter = (ruleSystemId: string): Character | null => {
    const rulePlugin = rulePluginOf(ruleSystemId);
    const pack = JSON.parse(rulePlugin?.pack ?? '{}') as StartPack;
    const workflow = pack.workflows?.find((candidate) => candidate.kind === 'create');
    if (!workflow) {
      return null;
    }
    const values = Object.fromEntries(
      Object.entries(pack.values ?? {}).flatMap(([key, value]) =>
        value.default === undefined ? [] : [[key, value.default]],
      ),
    );
    const state = { systemId: ruleSystemId, level: 1, values, choices: {}, entries: [] };
    const character: Character = {
      __typename: 'Character',
      id: `smoke-character-${characters.length + 1}`,
      ruleSystem: ruleSystemRef(ruleSystemId),
      rulePlugin,
      rulePluginNeedsClientUpdate: false,
      isCalculationOutdated: true,
      stateVersion: rulePlugin?.version ?? '1.0.0',
      migrationHold: null,
      pendingRuleSystemUpgrade: null,
      owner: { __typename: 'CharacterOwner', userId: 'smoke-user-id', displayName: 'Smoke Test' },
      currentCampaign: null,
      assignments: [],
      origin: null,
      viewerIsOwner: true,
      viewerCanChangeOwner: false,
      viewerCanEdit: true,
      name: null,
      aliases: [],
      status: 'DRAFT',
      state: null,
      play: null,
      calculation: null,
      lockedOptions: [],
      npcArticleId: null,
      draft: toDraft(workflow.id, workflow.steps[0]!.id, JSON.stringify(state)),
    };
    characters.push(character);
    return character;
  };

  const toDraft = (workflowId: string, stepId: string, state: string) => ({
    __typename: 'WorkflowDraft',
    workflowId,
    stepId,
    state,
  });

  const isObject = (value: unknown): value is JsonObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

  const mergePatch = (target: JsonObject, patch: JsonObject): JsonObject =>
    Object.entries(patch).reduce<JsonObject>(
      (merged, [key, value]) => {
        if (value === null) {
          const { [key]: _removed, ...kept } = merged;
          return kept;
        }
        const current = merged[key];
        return { ...merged, [key]: isObject(value) ? mergePatch(isObject(current) ? current : {}, value) : value };
      },
      { ...target },
    );

  const calculate = (character: Character) => {
    character.isCalculationOutdated = false;
    character.calculation = {
      __typename: 'CharacterCalculation',
      pluginVersion: character.rulePlugin?.version ?? '',
      stats: JSON.stringify({ values: {} }),
      rolls: '[]',
    };
  };

  const changeCharacter: Record<string, (character: Character, input: CharacterInput) => void> = {
    saveCharacterDraft: (character, { stepId, state, name }) => {
      character.name = name;
      character.draft = toDraft(character.draft?.workflowId ?? '', stepId, state);
    },
    completeCharacterWorkflow: (character) => {
      character.state = character.draft?.state ?? null;
      character.status = 'ACTIVE';
      character.draft = null;
      calculate(character);
    },
    startCharacterWorkflow: (character, { workflowId }) => {
      const pack = JSON.parse(character.rulePlugin?.pack ?? '{}') as StartPack;
      const workflow = pack.workflows?.find((candidate) => candidate.id === workflowId);
      const state = JSON.parse(character.state ?? '{}') as { level: number };
      const level = state.level + (workflow?.kind === 'advance' ? 1 : 0);
      character.draft = toDraft(workflowId, workflow?.steps[0]?.id ?? '', JSON.stringify({ ...state, level }));
    },
    changeCharacterPlay: (character, { patch }) => {
      const play = JSON.parse(character.play ?? '{}') as JsonObject;
      character.play = JSON.stringify(mergePatch(play, JSON.parse(patch) as JsonObject));
    },
    assignCharacter: (character, { campaignId }) => {
      const campaign = campaigns.find((candidate) => candidate.id === campaignId);
      character.currentCampaign = {
        __typename: 'CharacterCampaign',
        campaignId,
        name: campaign?.name ?? null,
        viewerCanOpen: campaign !== undefined,
      };
      character.assignments = [
        {
          __typename: 'CampaignAssignment',
          campaign: character.currentCampaign,
          assignedAt: '2026-12-01T09:00:00Z',
          endedAt: null,
        },
      ];
    },
  };

  const mutateCharacter = (name: string, input: CharacterInput): Character | null => {
    if (name === 'startOwnCharacter') {
      return startCharacter(input.ruleSystemId);
    }
    const index = characters.findIndex((candidate) => candidate.id === input.id);
    if (index < 0) {
      return null;
    }
    const character = { ...characters[index]! };
    changeCharacter[name]!(character, input);
    characters[index] = character;
    return character;
  };

  const createSession = (input: SessionInput): Record<string, unknown> | string => {
    const campaign = campaigns.find((candidate) => candidate.id === input.campaignId);

    if (!campaign) {
      return `unknown campaign ${input.campaignId}`;
    }

    const session = {
      __typename: 'Session',
      id: `smoke-session-${campaign.sessions.length + 1}`,
      title: input.title,
      status: input.date ? 'SCHEDULED' : 'DRAFT',
      date: input.date ?? null,
      campaign: { __typename: 'SessionCampaign', campaignId: campaign.id, name: campaign.name },
      proposals: [],
      voters: [],
      canReopenPoll: false,
      viewerCanEdit: true,
      viewerCanVote: false,
      plan: { __typename: 'SessionPlan', startScene: null, expectedScenes: [], prepTasks: [], guestWorld: null },
      run: { __typename: 'SessionRun', path: [], notes: '', fights: [] },
      logs: [],
    };
    campaign.sessions.push(session);
    return session;
  };

  const createArticle = ({ campaignId, name, category, parentId }: ArticleVariables) => {
    const campaign = campaigns.find((candidate) => candidate.id === campaignId);

    if (!campaign) {
      return `unknown campaign ${String(campaignId)}`;
    }

    const article = {
      __typename: 'Article',
      id: `smoke-article-${campaign.articles.length + 1}`,
      name,
      aliases: [],
      category,
      parentId: parentId ?? null,
      order: null,
      status: 'DRAFT',
      summary: null,
      content: null,
      role: null,
      viewerCanEdit: true,
      isCampaignArticle: true,
      npc:
        category === 'PERSON'
          ? {
              __typename: 'NpcDetails',
              appearance: null,
              background: null,
              motivation: null,
              relationships: null,
              rumours: null,
              secret: null,
              statblock: null,
              loot: [],
            }
          : null,
      appearsIn: category === 'PERSON' ? { __typename: 'NpcAppearances', articles: [], encounters: [] } : null,
      references: [],
      transitions: [],
    };
    campaign.articles.push(article);
    return article;
  };

  const sceneLinks = (campaign: Campaign) =>
    campaign.articles.flatMap(({ id, transitions }) =>
      (transitions as Transition[]).map(({ condition, target }) => ({
        __typename: 'SceneLink',
        sourceId: id,
        targetId: target.articleId,
        condition,
      })),
    );

  const articleSummaries = (campaign: Campaign) =>
    campaign.articles.map(({ id, ...article }) => ({ ...article, __typename: 'ArticleSummary', articleId: id }));

  const npcSummaries = (campaign: Campaign) =>
    articleSummaries(campaign)
      .filter(({ category }) => category === 'PERSON')
      .map((article) => {
        const parent = campaign.articles.find(({ id }) => id === article.parentId);
        return {
          ...article,
          __typename: 'NpcSummary',
          faction: null,
          location: null,
          parent: parent ? { __typename: 'NpcParent', articleId: parent.id, name: parent.name } : null,
        };
      });

  const updateArticle = ({ id, name, transitions }: ArticleChange) => {
    const campaign = campaigns.find(({ articles }) => articles.some((article) => article.id === id));

    if (!campaign) {
      return `unknown article ${id}`;
    }

    const article = campaign.articles.find((candidate) => candidate.id === id)!;
    return Object.assign(article, {
      name,
      transitions:
        transitions?.map(({ targetId, condition }) => ({
          __typename: 'SceneTransition',
          condition: condition ?? null,
          target: articleSummaries(campaign).find(({ articleId }) => articleId === targetId),
        })) ?? article.transitions,
    });
  };

  const setArticleStatus = ({ id, status }: ArticleStatusChange) => {
    const article = campaigns.flatMap(({ articles }) => articles).find((candidate) => candidate.id === id);

    return article ? Object.assign(article, { status }) : `unknown article ${id}`;
  };

  const xpOfEachOpponent = 100;
  const budget = { low: 150, moderate: 225, high: 400 };

  const ratingOf = (combatants: CombatantInput[]) => {
    const value = combatants
      .filter(({ side }) => side === 'ENEMY')
      .reduce((sum, { quantity }) => sum + quantity * xpOfEachOpponent, 0);
    const rating =
      value === 0
        ? 'trivial'
        : value <= budget.low
          ? 'low'
          : value <= budget.moderate
            ? 'moderate'
            : value <= budget.high
              ? 'high'
              : 'extreme';

    return {
      __typename: 'EncounterRating',
      issue: null,
      opponents: [],
      difficulty: {
        __typename: 'EncounterDifficulty',
        rating,
        value,
        thresholds: Object.entries(budget).map(([name, limit]) => ({
          __typename: 'DifficultyThreshold',
          rating: name,
          value: limit,
        })),
      },
    };
  };

  const sceneRef = (campaign: Campaign, id: string | null | undefined) => {
    const scene = campaign.articles.find((article) => article.id === id && article.category === 'SCENE');
    return scene ? { __typename: 'EncounterScene', articleId: scene.id, name: scene.name } : null;
  };
  const sessionRef = (campaign: Campaign, id: string | null | undefined) => {
    const session = campaign.sessions.find((candidate) => candidate.id === id);
    return session ? { __typename: 'EncounterSession', sessionId: session.id, title: session.title } : null;
  };

  const createEncounter = (input: EncounterInput) => {
    const campaign = campaigns.find((candidate) => candidate.id === input.campaignId);

    if (!campaign) {
      return `unknown campaign ${input.campaignId}`;
    }

    const encounter = {
      __typename: 'Encounter',
      id: `smoke-encounter-${campaign.encounters.length + 1}`,
      campaignId: campaign.id,
      title: input.title,
      combatants: [],
      party: [
        {
          __typename: 'EncounterCharacter',
          characterId: 'smoke-character',
          name: 'Mira',
          level: 3,
          status: 'ACTIVE',
          takesPart: true,
        },
      ],
      usesActiveParty: true,
      isPlayed: false,
      scene: sceneRef(campaign, input.sceneId),
      session: sessionRef(campaign, input.sessionId),
      rating: ratingOf([]),
    };
    campaign.encounters.push(encounter);
    return encounter;
  };

  const changeEncounter = (
    id: unknown,
    change: (campaign: Campaign, encounter: Encounter) => Record<string, unknown>,
  ) => {
    for (const campaign of campaigns) {
      const encounter = campaign.encounters.find((candidate) => candidate.id === id);
      if (encounter) {
        return Object.assign(encounter, change(campaign, encounter));
      }
    }
    return `unknown encounter ${String(id)}`;
  };

  let combatantCount = 0;
  const encounterMutations: Record<string, (input: Record<string, unknown>) => Record<string, unknown> | string> = {
    createEncounter: (input) => createEncounter(input as EncounterInput),
    changeEncounterCombatants: ({ id, combatants }) =>
      changeEncounter(id, () => ({
        combatants: (combatants as CombatantInput[]).map((combatant) => ({
          __typename: 'Combatant',
          ...combatant,
          id: combatant.id ?? `smoke-combatant-${++combatantCount}`,
          loot: (combatant.loot ?? []).map((item) => ({ __typename: 'LootItem', ...item })),
        })),
        rating: ratingOf(combatants as CombatantInput[]),
      })),
    setEncounterPlayed: ({ id, isPlayed }) => changeEncounter(id, () => ({ isPlayed })),
    linkEncounterToScene: ({ id, sceneId }) =>
      changeEncounter(id, (campaign) => ({ scene: sceneRef(campaign, sceneId as string | null) })),
    linkEncounterToSession: ({ id, sessionId }) =>
      changeEncounter(id, (campaign) => ({ session: sessionRef(campaign, sessionId as string | null) })),
  };

  let stepCount = 0;
  const fightersOf = ({ combatants, party }: Encounter): Fighter[] => {
    const fighter = (fighterId: string, name: string, side: string, values: Record<string, unknown>) => ({
      __typename: 'Fighter',
      fighterId,
      combatantId: null,
      characterId: null,
      name,
      number: 1,
      side,
      groupKey: fighterId,
      initiative: null,
      initiativeBonus: 0,
      initiativeDice: null,
      maximumHitPoints: null,
      damage: 0,
      conditions: [],
      isOut: false,
      ...values,
    });

    return [
      ...combatants.flatMap(({ id, name, side, quantity }) =>
        Array.from({ length: quantity }, (_, index) =>
          fighter(`${id}-${index + 1}`, name, side, {
            combatantId: id,
            number: index + 1,
            groupKey: id,
            maximumHitPoints: 10,
          }),
        ),
      ),
      ...party
        .filter(({ takesPart }) => takesPart)
        .map(({ characterId, name }) => fighter(characterId, name, 'PARTY', { characterId })),
    ];
  };

  const runMutations: Record<
    string,
    (run: SessionRun, input: Record<string, unknown>, campaign: Campaign) => Partial<SessionRun> | string
  > = {
    changeSessionPath: ({ path }, { steps }, { articles }) => ({
      path: (steps as PathStepInput[]).map(
        ({ id, sceneId, note }) =>
          path.find(({ stepId }) => stepId === id) ?? {
            __typename: 'SessionPathStep',
            stepId: `smoke-step-${++stepCount}`,
            sceneId: sceneId ?? null,
            sceneName: articles.find((article) => article.id === sceneId)?.name ?? null,
            isSceneAvailable: articles.some((article) => article.id === sceneId),
            note: note ?? null,
          },
      ),
    }),
    changeSessionNotes: (_run, { notes }) => ({ notes: String(notes) }),
    startSessionFight: ({ fights }, { encounterId }, { encounters }) => {
      const encounter = encounters.find(({ id }) => id === encounterId);
      return encounter
        ? {
            fights: [
              ...fights.filter((fight) => fight.encounterId !== encounter.id),
              {
                __typename: 'SessionFight',
                encounterId: encounter.id,
                round: 0,
                activeFighterId: null,
                fighters: fightersOf(encounter),
                endedAt: null,
              },
            ],
          }
        : `unknown encounter ${String(encounterId)}`;
    },
    changeSessionFight: ({ fights }, { encounterId, round, activeFighterId, fighters }) => ({
      fights: fights.map((fight) =>
        fight.encounterId === encounterId
          ? {
              ...fight,
              round,
              activeFighterId,
              fighters: fight.fighters.map((fighter) => ({
                ...fighter,
                ...(fighters as Fighter[]).find(({ fighterId }) => fighterId === fighter.fighterId),
              })),
            }
          : fight,
      ),
    }),
  };

  const changeRun = (name: string, input: Record<string, unknown>) => {
    for (const campaign of campaigns) {
      const session = campaign.sessions.find(({ id }) => id === input.id);
      if (session) {
        const change = runMutations[name]!(session.run, input, campaign);
        return typeof change === 'string' ? change : Object.assign(session, { run: { ...session.run, ...change } });
      }
    }
    return `unknown session ${String(input.id)}`;
  };

  const addSessionLog = ({ sessionId, kind, text, secret }: SessionLogInput) => {
    const session = campaigns.flatMap(({ sessions }) => sessions).find(({ id }) => id === sessionId);

    if (!session) {
      return `unknown session ${sessionId}`;
    }

    const log = {
      __typename: 'SessionLog',
      id: `smoke-log-${session.logs.length + 1}`,
      kind,
      text: text ?? '',
      secret: secret || null,
      isReleased: false,
      isSecretReleased: secret ? false : null,
      viewerCanEdit: true,
      createdAt: '2026-12-04T23:00:00Z',
      author: { __typename: 'SessionLogAuthor', displayName: 'Smoke Test', isViewer: true },
      character: null,
    };
    session.logs.push(log);
    return log;
  };

  const withCampaigns = (world: World) => ({
    ...world,
    campaigns: campaigns.filter((campaign) => campaign.world.worldId === world.id),
    guestCampaigns: [],
  });

  const fail = (message: string): SmokeGraphQLResponse => {
    unexpected.push(message);
    return { errors: [{ message }] };
  };

  const answer = (request: SmokeGraphQLRequest): SmokeGraphQLResponse => {
    const query = request.query ?? '';
    const variables = request.variables ?? {};
    const operation = /(query|mutation|subscription)\s+(\w+)/.exec(query);

    if (operation?.[1] === 'query') {
      const world = worlds.find((candidate) => candidate.id === variables.id);
      const found = campaigns.find((candidate) => candidate.id === (variables.campaignId ?? variables.id));
      const campaign = found && {
        ...found,
        characters: characters.filter((character) => character.currentCampaign?.campaignId === found.id),
      };
      return {
        data: {
          apiVersion: '1.0.0',
          myWorlds: worlds.map((candidate) => ({ ...withCampaigns(candidate), articles: [] })),
          myCampaigns: campaigns.map((candidate) => ({ ...candidate, articles: articleSummaries(candidate) })),
          myCharacters: characters,
          character: characters.find((candidate) => candidate.id === variables.characterId) ?? null,
          mySessions: campaigns.flatMap((candidate) => candidate.sessions),
          myNotifications: [],
          myPreferences: {
            __typename: 'UserPreferences',
            theme: null,
            locale: null,
            studioHintDismissed: null,
            measurementSystem: null,
          },
          readableBooks: [],
          ruleSystems,
          myInvitations: [],
          invitation: null,
          knownPeople: [],
          world: world ? withCampaigns(world) : null,
          campaign: campaign
            ? {
                ...campaign,
                articles: articleSummaries(campaign),
                npcs: npcSummaries(campaign),
                sceneTransitions: sceneLinks(campaign),
                worldArticles: [],
              }
            : null,
          rulePlugin: rulePluginOf(variables.systemId as string),
          ...compendiumData(variables),
          node:
            world ??
            (campaign?.id === variables.id ? campaign : null) ??
            campaigns
              .flatMap(({ articles, sessions }) => [...articles, ...sessions])
              .find((candidate) => candidate.id === variables.id) ??
            null,
        },
      };
    }

    if (operation?.[1] === 'mutation' && /\bupdateMyPreferences\s*\(/.test(query)) {
      return {
        data: { updateMyPreferences: { __typename: 'UpdateMyPreferencesPayload', preferences: null, errors: null } },
      };
    }

    if (operation?.[1] === 'mutation' && /\bcreateWorld\s*\(/.test(query)) {
      mutations.push({ name: 'createWorld', variables });
      const world = createWorld(variables.world as WorldInput);
      return { data: { createWorld: { __typename: 'CreateWorldPayload', world, errors: null } } };
    }

    if (operation?.[1] === 'mutation' && /\bcreateCampaign\s*\(/.test(query)) {
      mutations.push({ name: 'createCampaign', variables });
      const campaign = createCampaign(variables.input as SmokeCampaignInput);
      if (typeof campaign === 'string') {
        return fail(`createCampaign failed: ${campaign}`);
      }
      return { data: { createCampaign: { __typename: 'CreateCampaignPayload', campaign, errors: null } } };
    }

    const characterMutation = ['startOwnCharacter', ...Object.keys(changeCharacter)].find((name) =>
      new RegExp(`\\b${name}\\s*\\(`).test(query),
    );
    if (operation?.[1] === 'mutation' && characterMutation) {
      mutations.push({ name: characterMutation, variables });
      const character = mutateCharacter(characterMutation, variables.input as CharacterInput);
      if (!character) {
        return fail(`${characterMutation} failed: unknown character or rule system`);
      }
      return { data: { [characterMutation]: { character, errors: null } } };
    }

    if (operation?.[1] === 'mutation' && /\bcreateSession\s*\(/.test(query)) {
      mutations.push({ name: 'createSession', variables });
      const session = createSession(variables.input as SessionInput);
      if (typeof session === 'string') {
        return fail(`createSession failed: ${session}`);
      }
      return { data: { createSession: { __typename: 'CreateSessionPayload', session, errors: null } } };
    }

    if (operation?.[1] === 'mutation' && /\baddSessionLog\s*\(/.test(query)) {
      mutations.push({ name: 'addSessionLog', variables });
      const sessionLog = addSessionLog(variables.input as SessionLogInput);
      if (typeof sessionLog === 'string') {
        return fail(`addSessionLog failed: ${sessionLog}`);
      }
      return { data: { addSessionLog: { __typename: 'AddSessionLogPayload', sessionLog, errors: null } } };
    }

    if (operation?.[1] === 'mutation' && /\bcreateArticle\s*\(/.test(query)) {
      mutations.push({ name: 'createArticle', variables });
      const article = createArticle(variables as ArticleVariables);
      if (typeof article === 'string') {
        return fail(`createArticle failed: ${article}`);
      }
      return { data: { createArticle: { __typename: 'CreateArticlePayload', article, errors: null } } };
    }

    if (operation?.[1] === 'mutation' && /\bupdateArticle\s*\(/.test(query)) {
      mutations.push({ name: 'updateArticle', variables });
      const article = updateArticle(variables as ArticleChange);
      if (typeof article === 'string') {
        return fail(`updateArticle failed: ${article}`);
      }
      return { data: { updateArticle: { __typename: 'UpdateArticlePayload', article, errors: null } } };
    }

    if (operation?.[1] === 'mutation' && /\bsetArticleStatus\s*\(/.test(query)) {
      mutations.push({ name: 'setArticleStatus', variables });
      const article = setArticleStatus(variables as ArticleStatusChange);
      if (typeof article === 'string') {
        return fail(`setArticleStatus failed: ${article}`);
      }
      return { data: { setArticleStatus: { __typename: 'SetArticleStatusPayload', article, errors: null } } };
    }

    const runMutation = Object.keys(runMutations).find((name) => new RegExp(`\\b${name}\\s*\\(`).test(query));
    if (operation?.[1] === 'mutation' && runMutation) {
      mutations.push({ name: runMutation, variables });
      const session = changeRun(runMutation, variables.input as Record<string, unknown>);
      if (typeof session === 'string') {
        return fail(`${runMutation} failed: ${session}`);
      }
      return { data: { [runMutation]: { __typename: 'SessionPayload', session, errors: null } } };
    }

    const encounterMutation = /\{\s*(\w+)\s*\(/.exec(query)?.[1] ?? '';
    const changeOf = encounterMutations[encounterMutation];
    if (operation?.[1] === 'mutation' && changeOf) {
      mutations.push({ name: encounterMutation, variables });
      const encounter = changeOf(variables.input as Record<string, unknown>);
      if (typeof encounter === 'string') {
        return fail(`${encounterMutation} failed: ${encounter}`);
      }
      return { data: { [encounterMutation]: { __typename: 'EncounterPayload', encounter, errors: null } } };
    }

    return fail(`Unexpected GraphQL call: ${operation?.[2] ?? 'anonymous'}`);
  };

  const resolve = (request: SmokeGraphQLRequest): SmokeGraphQLResponse => {
    const unasked = ['pack', 'script'].filter((field) => !new RegExp(`\\b${field}\\b`).test(request.query ?? ''));
    return JSON.parse(
      JSON.stringify(answer(request), (key, value: unknown) => (unasked.includes(key) ? undefined : value)),
    ) as SmokeGraphQLResponse;
  };

  return { resolve, mutations, unexpected };
}
