import { smokeRulePlugin } from './smoke-rule-plugin';

const appearance = (color: string) => ({ __typename: 'Appearance', color, coverImageId: null });

const ruleSystem = {
  __typename: 'RuleSystem',
  id: 'dnd-2024',
  name: 'D&D 2024',
  status: 'ACTIVE',
  officialSettings: ['Eberron'],
};

const members = (kind: 'Campaign' | 'World', viewerRole: string, otherRole: string) => [
  {
    __typename: `${kind}Member`,
    userId: 'smoke-user-id',
    displayName: 'Smoke Test',
    email: 'smoke@example.com',
    role: viewerRole,
    isViewer: true,
    isInherited: false,
    campaigns: [],
  },
  {
    __typename: `${kind}Member`,
    userId: 'smoke-other-id',
    displayName: 'Aria',
    email: 'aria@example.com',
    role: otherRole,
    isViewer: false,
    isInherited: kind === 'World',
    campaigns: kind === 'World' ? [{ __typename: 'WorldMemberCampaign', campaignId: 'smoke-id', name: 'Aerthos' }] : [],
  },
];

const openInvitation = {
  invitationId: 'smoke-open-invitation',
  token: 'smoke-open-token',
  name: null,
  email: 'bram@example.com',
  invitedAt: '2026-12-01T09:00:00Z',
};

const worldMembership = {
  __typename: 'WorldMembership',
  viewerCanManage: true,
  members: members('World', 'OWNER', 'READER'),
  invitations: [{ __typename: 'WorldInvitation', ...openInvitation }],
};

const campaignMembership = {
  __typename: 'CampaignMembership',
  viewerCanManage: true,
  members: members('Campaign', 'GAME_MASTER', 'PLAYER'),
  invitations: [{ __typename: 'CampaignInvitation', ...openInvitation, role: 'PLAYER' }],
};

const invitation = {
  __typename: 'Invitation',
  token: 'smoke-token',
  kind: 'CAMPAIGN',
  campaignId: 'smoke-other-campaign',
  worldId: null,
  targetName: 'Shadows of Sharn',
  role: 'PLAYER',
  invitedBy: 'Aria',
  viewerIsMember: false,
};

const world = {
  __typename: 'World',
  id: 'smoke-world',
  name: 'Aerthos',
  kind: 'OWN',
  settingName: null,
  description:
    '## Aerthos\n\nA **shattered** continent. See the [map](https://example.com).\n\n- Seven sky kingdoms\n- [x] Session zero',
  settingNotes: '> Low magic, no resurrection.',
  viewerRole: 'OWNER',
  viewerCanEdit: true,
  viewerCanDelete: true,
  ruleSystem: null,
  appearance: appearance('EMERALD'),
  membership: worldMembership,
};

const campaign = {
  __typename: 'Campaign',
  id: 'smoke-campaign',
  name: 'The Sunken Crown',
  kind: 'CAMPAIGN',
  pitch: 'A *drowned* kingdom rises.\n\n- Dive\n- Survive',
  startLevel: 3,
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
  ruleSystem: { __typename: 'RuleSystem', id: ruleSystem.id, name: ruleSystem.name },
  party: { __typename: 'Party', name: 'The Tide Breakers', plannedPlayers: ['Aria', 'Bram'] },
  rhythm: {
    __typename: 'Rhythm',
    kind: 'WEEKLY',
    slots: [{ __typename: 'RhythmSlot', day: 'FRIDAY', time: '19:00:00', weeks: [] }],
  },
  appearance: appearance('INDIGO'),
  membership: campaignMembership,
  rulePlugin: smokeRulePlugin,
  rulePluginNeedsClientUpdate: false,
  ruleSystemMajor: 1,
  pendingRuleSystemUpgrade: { __typename: 'RuleSystemUpgrade', fromVersion: '1.0.0', toVersion: '2.0.0' },
};

const sessionCampaign = { __typename: 'SessionCampaign', campaignId: campaign.id, name: campaign.name };
const voter = { __typename: 'SessionVoter', userId: 'smoke-other-id', displayName: 'Aria', isViewer: false };

const session = {
  __typename: 'Session',
  id: 'smoke-session',
  title: 'Session 1',
  status: 'DATE_POLL',
  date: null,
  campaign: sessionCampaign,
  proposals: ['2099-01-02T19:00:00', '2099-01-09T19:00:00'].map((date, index) => ({
    __typename: 'DateProposal',
    proposalId: `smoke-proposal-${index + 1}`,
    date,
    proposedBy: index === 1 ? voter : null,
    votes: index === 1 ? [{ __typename: 'SessionVote', userId: voter.userId, vote: 'YES' }] : [],
  })),
  voters: [voter],
  canReopenPoll: false,
  viewerCanEdit: true,
  viewerCanVote: false,
  plan: {
    __typename: 'SessionPlan',
    startScene: null,
    expectedScenes: [],
    prepTasks: [{ __typename: 'PrepTask', taskId: 'smoke-task', text: 'Print the maps', isDone: false }],
    guestWorld: null,
  },
  run: { __typename: 'SessionRun', path: [], notes: 'The harbour master lied.', fights: [] },
  logs: [
    {
      __typename: 'SessionLog',
      id: 'smoke-log',
      kind: 'GAME_MASTER',
      text: 'The ferry sank.',
      secret: 'Aria cut the rope.',
      isReleased: false,
      isSecretReleased: false,
      viewerCanEdit: true,
      createdAt: '2026-12-01T09:00:00Z',
      author: { __typename: 'SessionLogAuthor', displayName: 'Smoke Test', isViewer: true },
      character: null,
    },
  ],
};

const notification = {
  __typename: 'Notification',
  id: 'smoke-notification',
  kind: 'DATE_PROPOSED',
  actorName: 'Aria',
  date: '2099-01-09T19:00:00',
  createdAt: '2026-12-01T09:00:00Z',
  isRead: false,
  campaign: sessionCampaign,
  session: { __typename: 'NotificationSession', sessionId: session.id, title: session.title },
};

const characterCampaign = {
  __typename: 'CharacterCampaign',
  campaignId: campaign.id,
  name: campaign.name,
  viewerCanOpen: true,
};

const character = {
  __typename: 'Character',
  id: 'smoke-character',
  ruleSystem,
  rulePlugin: smokeRulePlugin,
  rulePluginNeedsClientUpdate: false,
  isCalculationOutdated: true,
  stateVersion: '1.0.0',
  migrationHold: null,
  pendingRuleSystemUpgrade: null,
  owner: { __typename: 'CharacterOwner', userId: 'smoke-user-id', displayName: 'Smoke Test' },
  currentCampaign: characterCampaign,
  assignments: [
    {
      __typename: 'CampaignAssignment',
      campaign: characterCampaign,
      assignedAt: '2026-12-01T09:00:00Z',
      endedAt: null,
    },
  ],
  origin: null,
  viewerIsOwner: true,
  viewerCanChangeOwner: false,
  name: 'Mira',
  aliases: [] as string[],
  status: 'DRAFT',
  state: null,
  draft: {
    __typename: 'WorkflowDraft',
    workflowId: 'create',
    stepId: 'background',
    state: JSON.stringify({
      systemId: ruleSystem.id,
      level: 1,
      values: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
      choices: {},
      entries: [{ id: 'dnd-2024:class:fighter' }, { id: 'dnd-2024:background:soldier' }],
    }),
  },
  play: null,
  calculation: null,
  lockedOptions: [],
  npcArticleId: null,
  viewerCanEdit: true,
};

const statblockData = JSON.stringify({
  size: 'medium',
  type: 'Humanoid',
  cr: '1/2',
  ac: 14,
  hp: 11,
  abilities: { str: { score: 13 }, dex: { score: 12 } },
  saves: ['dex'],
  skills: [{ id: 'stealth', bonus: 3 }],
  actions: '***Spear.*** The guard **stabs**.',
});

const statblock = {
  __typename: 'Statblock',
  id: 'smoke-statblock',
  campaignId: campaign.id,
  name: 'Harbour Guard',
  data: statblockData,
  notes: 'Knows the *captain*.',
  stateVersion: '1.0.0',
  migrationHold: null,
  copiedFromEntryId: null,
  baseEntryId: null,
  baseStatblockId: null,
  view: {
    __typename: 'StatblockView',
    data: statblockData,
    baseData: null,
    baseName: null,
    isBaseAvailable: true,
    summary: 'CR 1/2 · 100 XP',
  },
};

const summary = (article: typeof wikiArticle) => ({
  __typename: 'ArticleSummary',
  articleId: article.id,
  parentId: article.parentId,
  name: article.name,
  category: article.category,
  order: article.order,
  status: article.status,
  summary: article.summary,
  isCampaignArticle: article.isCampaignArticle,
});

const wikiArticle = {
  __typename: 'Article',
  id: 'smoke-article',
  name: 'Port Lantern',
  aliases: [] as string[],
  category: 'SETTLEMENT',
  parentId: null as string | null,
  order: null as number | null,
  status: 'PUBLISHED',
  summary: 'A harbour town in the fog.',
  content: '## Harbour\n\nFish, fog and **smugglers**.',
  role: null as string | null,
  viewerCanEdit: true,
  isCampaignArticle: false,
  npc: null as unknown,
  appearsIn: null as unknown,
  references: [] as unknown[],
  transitions: [] as unknown[],
};

const campaignArticle = {
  ...wikiArticle,
  id: 'smoke-campaign-article',
  name: 'Captain Vex',
  content: 'She hides with Mira in Port Lantern. A Harbour Guard and a Bandit look for her.',
  category: 'PERSON',
  status: 'PUBLISHED',
  summary: 'Smuggler queen.',
  role: 'Smuggler',
  isCampaignArticle: true,
  npc: {
    __typename: 'NpcDetails',
    appearance: 'A **scar** across the cheek.',
    background: null,
    motivation: null,
    relationships: null,
    rumours: 'She is a ghost.',
    secret: 'Works for the crown.',
    statblock: {
      __typename: 'NpcStatblock',
      entryId: null,
      statblockId: statblock.id,
      characterId: null,
      character: null,
    },
    loot: [
      { __typename: 'LootItem', entryId: 'dnd-2024:monster:smoke-bandit', text: null },
      { __typename: 'LootItem', entryId: null, text: '2W6 gold' },
    ],
  },
  references: [
    {
      __typename: 'ArticleReference',
      field: 'location',
      target: {
        __typename: 'ArticleSummary',
        articleId: wikiArticle.id,
        name: wikiArticle.name,
        category: wikiArticle.category,
        isCampaignArticle: false,
      },
    },
  ],
};

const sheetNpc = {
  ...campaignArticle,
  id: 'smoke-sheet-npc',
  name: 'Old Marrow',
  npc: {
    ...campaignArticle.npc,
    statblock: {
      __typename: 'NpcStatblock',
      entryId: null,
      statblockId: null,
      characterId: character.id,
      character: { __typename: 'Character', id: character.id, name: character.name },
    },
  },
};

const harbourScene = {
  ...wikiArticle,
  id: 'smoke-scene-harbour',
  name: 'The fog bell',
  category: 'SCENE',
  parentId: 'smoke-plot' as string | null,
  order: 1 as number | null,
  summary: 'Someone rings the bell.',
  isCampaignArticle: true,
};

const arrivalScene = {
  ...harbourScene,
  id: 'smoke-scene-arrival',
  name: 'Arrival by night',
  order: 0 as number | null,
  summary: 'The ship comes in late.',
  transitions: [
    { __typename: 'SceneTransition', condition: 'if they stay on deck', target: summary(harbourScene) },
  ] as unknown[],
};

const plot = {
  ...wikiArticle,
  id: 'smoke-plot',
  name: 'The drowned lantern',
  category: 'PLOT',
  summary: 'A light burns under water.',
  isCampaignArticle: true,
};

const npcSummaries = [campaignArticle, sheetNpc].map((article) => ({
  __typename: 'NpcSummary',
  articleId: article.id,
  name: article.name,
  summary: article.summary,
  status: article.status,
  role: article.role,
  faction: null,
  location: wikiArticle.name,
  parent: null,
}));

const campaignArticles = [campaignArticle, sheetNpc, plot, arrivalScene, harbourScene].map(summary);

const linkTarget = (
  kind: string,
  targetId: string,
  name: string,
  category: string | null,
  isCampaignArticle: boolean,
) => ({
  __typename: 'LinkTarget',
  kind,
  targetId,
  name,
  aliases: [],
  category,
  isCampaignArticle,
});

const articleTarget = ({ id, name, category, isCampaignArticle }: typeof wikiArticle) =>
  linkTarget('ARTICLE', id, name, category, isCampaignArticle);

const sceneTransitions = [
  {
    __typename: 'SceneLink',
    sourceId: arrivalScene.id,
    targetId: harbourScene.id,
    condition: 'if they stay on deck',
  },
];

const compendiumEntry = {
  __typename: 'CompendiumEntry',
  id: 'dnd-2024:monster:smoke-bandit',
  replacedIds: [],
  systemId: 'dnd-2024',
  type: 'monster',
  name: 'Bandit',
  description: '### Actions\n\n***Club.*** A **rough** outlaw strikes.',
  language: 'en',
  restricted: false,
  removed: false,
  textSource: 'SRD 5.2',
  sources: [{ __typename: 'CompendiumEntrySource', source: 'SRD 5.2', kind: 'srd', page: 344 }],
  imageId: null,
  imageCampaignId: null,
  imageUrl: null,
  imageAlt: null,
  imageCredit: null,
  tags: [],
  choices: null,
  grants: null,
  progression: null,
  prerequisites: null,
  params: null,
  capacity: null,
  data: JSON.stringify({ ac: 11, hp: 9, cr: 0.25, abilities: { str: { score: 12, mod: 1, save: 1 } } }),
  view: JSON.stringify({
    facts: [{ id: 'armorClass', label: { en: 'Armor class' }, path: 'ac' }],
    scores: [
      {
        id: 'str',
        label: { en: 'Str', de: 'Stä' },
        score: 'abilities.str.score',
        modifier: 'abilities.str.mod',
        save: 'abilities.str.save',
      },
    ],
  }),
  rolls: null,
  facets: [{ __typename: 'EntryFacet', key: 'cr', label: 'Challenge rating', values: ['1/4'] }],
  rarity: { __typename: 'EntryRarity', level: 3, name: 'Rare' },
  resolvedRolls: [],
};

const encounter = {
  __typename: 'Encounter',
  id: 'smoke-encounter',
  campaignId: campaign.id,
  title: 'Ambush in the fog',
  combatants: [
    {
      __typename: 'Combatant',
      id: 'smoke-combatant-1',
      name: compendiumEntry.name,
      entryId: compendiumEntry.id,
      statblockId: null,
      npcId: null,
      side: 'ENEMY',
      quantity: 3,
      loot: [{ __typename: 'LootItem', entryId: null, text: '2d6 gold' }],
    },
    {
      __typename: 'Combatant',
      id: 'smoke-combatant-2',
      name: campaignArticle.name,
      entryId: null,
      statblockId: null,
      npcId: campaignArticle.id,
      side: 'ALLY',
      quantity: 1,
      loot: [],
    },
  ],
  party: [
    {
      __typename: 'EncounterCharacter',
      characterId: character.id,
      name: character.name,
      level: 1,
      status: 'ACTIVE',
      takesPart: true,
    },
  ],
  usesActiveParty: true,
  isPlayed: false,
  scene: { __typename: 'EncounterScene', articleId: arrivalScene.id, name: arrivalScene.name },
  session: { __typename: 'EncounterSession', sessionId: session.id, title: session.title },
  rating: {
    __typename: 'EncounterRating',
    issue: null,
    opponents: [],
    difficulty: {
      __typename: 'EncounterDifficulty',
      rating: 'extreme',
      value: 150,
      thresholds: [
        { __typename: 'DifficultyThreshold', rating: 'low', value: 50 },
        { __typename: 'DifficultyThreshold', rating: 'moderate', value: 75 },
        { __typename: 'DifficultyThreshold', rating: 'high', value: 100 },
      ],
    },
  },
};

const fighter = {
  __typename: 'Fighter',
  number: null,
  initiativeBonus: 1,
  initiativeDice: null,
  conditions: [],
  isOut: false,
};

const running = {
  ...session,
  plan: {
    ...session.plan,
    startScene: { __typename: 'PlannedScene', articleId: arrivalScene.id, name: arrivalScene.name },
  },
  run: {
    __typename: 'SessionRun',
    path: [
      {
        __typename: 'PathStep',
        stepId: 'smoke-step',
        sceneId: arrivalScene.id,
        sceneName: arrivalScene.name,
        isSceneAvailable: true,
        note: 'They stayed on deck.',
      },
    ],
    notes: session.run.notes,
    fights: [
      {
        __typename: 'SessionFight',
        encounterId: encounter.id,
        startedAt: '2026-12-01T19:00:00Z',
        endedAt: null,
        round: 2,
        activeFighterId: 'smoke-fighter-1',
        fighters: [
          {
            ...fighter,
            fighterId: 'smoke-fighter-1',
            combatantId: 'smoke-combatant-1',
            characterId: null,
            name: compendiumEntry.name,
            side: 'ENEMY',
            groupKey: 'smoke-combatant-1',
            initiative: 15,
            maximumHitPoints: 11,
            damage: 4,
          },
          {
            ...fighter,
            fighterId: 'smoke-fighter-2',
            combatantId: null,
            characterId: character.id,
            name: character.name,
            side: 'ALLY',
            groupKey: character.id,
            initiative: 12,
            maximumHitPoints: null,
            damage: 0,
          },
        ],
      },
    ],
  },
};

export const smokeNodes: Record<string, unknown> = Object.fromEntries(
  [wikiArticle, campaignArticle, sheetNpc, plot, arrivalScene, harbourScene, running].map((node) => [node.id, node]),
);

export const smokeNames = {
  wikiArticle: wikiArticle.name,
  compendiumEntry: compendiumEntry.name,
  plot: plot.name,
  arrivalScene: arrivalScene.name,
  harbourScene: harbourScene.name,
};

const book = {
  __typename: 'Book',
  id: 'dnd-2024:smoke-book',
  systemId: 'dnd-2024',
  ruleSystemName: 'D&D 2024',
  name: 'Smoke Handbook',
  isLicensed: true,
  version: '1.0.0',
  entryCount: 12,
  ownerCount: 1,
  ownerNames: ['Smoke Test'],
};

const openBookId = 'dnd-2024:smoke-free-rules';

const readableChapters = [
  {
    __typename: 'ReadableChapter',
    chapterId: 'basics',
    title: 'Basics',
    sections: [
      { __typename: 'ReadableSection', sectionId: 'rolling', title: 'Rolling dice', page: 1 },
      { __typename: 'ReadableSection', sectionId: 'legal', title: 'Legal', page: 2 },
    ],
  },
];

const campaignBook = {
  __typename: 'CampaignBook',
  id: `${campaign.id}:${book.id}`,
  bookId: book.id,
  name: book.name,
  published: '2024-09',
  isOpen: true,
  unlockedByViewer: true,
  viewerCanUnlock: true,
};

const newerCampaignBook = {
  ...campaignBook,
  id: `${campaign.id}:dnd-2024:smoke-almanac`,
  bookId: 'dnd-2024:smoke-almanac',
  name: 'Smoke Almanac',
  published: '2025-03-04',
};

const bookConflict = {
  __typename: 'BookConflict',
  shownBookId: newerCampaignBook.bookId,
  shownBookName: newerCampaignBook.name,
  replacedBookId: campaignBook.bookId,
  replacedBookName: campaignBook.name,
  entries: [{ __typename: 'ConflictingEntry', entryId: compendiumEntry.id, name: compendiumEntry.name }],
};

const bookOwner = {
  __typename: 'BookOwner',
  id: 'smoke-owner',
  displayName: 'Smoke Test',
  email: 'smoke@example.com',
  bookIds: [book.id],
};

const sectionLink = {
  __typename: 'BookSectionLink',
  chapterId: 'basics',
  sectionId: 'rolling',
  title: 'Rolling dice',
};

export const smokeIds = {
  entry: compendiumEntry.id,
  book: book.id,
  openBook: openBookId,
  world: world.id,
  campaign: campaign.id,
  session: session.id,
  character: character.id,
  statblock: statblock.id,
  encounter: encounter.id,
  wikiArticle: wikiArticle.id,
  campaignArticle: campaignArticle.id,
  sheetNpc: sheetNpc.id,
  plot: plot.id,
  arrivalScene: arrivalScene.id,
  invitation: invitation.token,
  migrationRun: 'smoke-migration-run',
};

campaignArticle.appearsIn = {
  __typename: 'NpcAppearances',
  articles: [summary(arrivalScene)],
  encounters: [{ __typename: 'NpcEncounter', encounterId: encounter.id, title: encounter.title }],
};

const migrationRun = {
  __typename: 'MigrationRun',
  id: 'smoke-migration-run',
  ruleSystemId: ruleSystem.id,
  ruleSystemName: ruleSystem.name,
  targetVersion: '1.1.0',
  trigger: 'INSTALL',
  status: 'COMPLETED',
  campaignName: null,
  counts: { __typename: 'MigrationCounts', migrated: 12, failed: 1, waiting: 0, reverted: 0, changedSince: 0 },
  createdAt: '2026-12-01T09:00:00Z',
  finishedAt: '2026-12-01T09:01:00Z',
  backupsUntil: '2026-12-31T09:01:00Z',
  revertedAt: null,
  canBeTakenBack: true,
  replacements: [],
  causeName: null,
};

const compendiumTypes = [
  'monster',
  'spell',
  'magic-item',
  'item',
  'weapon',
  'armor',
  'rule',
  'feat',
  'class',
  'subclass',
  'species',
  'background',
  'feature',
  'skill',
];

const sectionParagraph =
  'A long paragraph shows how wide the text of a book gets on a large screen, because a line that is too long is hard to read and the eye does not find the start of the next one.';

export const smokePreferencesAnswer = {
  updateMyPreferences: { __typename: 'UpdateMyPreferencesPayload', preferences: null, errors: null },
};

export const smokeGraphQLData = {
  apiVersion: '1.0.0',
  myCampaigns: [{ ...campaign, articles: campaignArticles, statblocks: [statblock], encounters: [encounter] }],
  myWorlds: [{ ...world, articles: [summary(wikiArticle)] }],
  myCharacters: [character],
  mySessions: [session],
  myNotifications: [notification],
  ruleSystems: [ruleSystem],
  myInvitations: [invitation],
  invitation,
  knownPeople: [{ __typename: 'KnownPerson', userId: 'smoke-known-id', displayName: 'Cleo' }],
  viewer: { __typename: 'User', id: 'smoke-viewer', isAdministrator: true },
  myPreferences: {
    __typename: 'UserPreferences',
    theme: null,
    locale: null,
    studioHintDismissed: null,
    measurementSystem: null,
  },
  contentPacks: [
    {
      __typename: 'ContentPack',
      id: 'smoke-content-pack',
      packId: 'smoke-handbook',
      ruleSystemName: ruleSystem.name,
      version: '1.0.0',
      sourceNames: ['Smoke Handbook', 'Smoke Reference Document'],
      entryCount: 128,
      isFromPlugin: false,
      retiredAt: null,
    },
    {
      __typename: 'ContentPack',
      id: 'smoke-retired-pack',
      packId: 'smoke-bestiary',
      ruleSystemName: ruleSystem.name,
      version: '0.9.0',
      sourceNames: ['Smoke Bestiary'],
      entryCount: 12,
      isFromPlugin: false,
      retiredAt: '2026-12-01T09:00:00Z',
    },
  ],
  migrationRuns: [migrationRun],
  migrationRun: {
    __typename: 'MigrationRunDetail',
    run: migrationRun,
    items: [
      {
        __typename: 'MigrationItem',
        kind: 'CHARACTER',
        subjectId: character.id,
        outcome: 'FAILED',
        name: character.name,
        message: 'The hook "migrate" failed.',
      },
    ],
  },
  books: [book],
  bookOwners: {
    __typename: 'BookOwnersConnection',
    totalCount: 1,
    edges: [{ __typename: 'BookOwnersEdge', cursor: 'MA==', node: bookOwner }],
    pageInfo: { __typename: 'PageInfo', endCursor: 'MA==', hasNextPage: false },
  },
  campaign: {
    ...campaign,
    books: [newerCampaignBook, campaignBook],
    hasImportedBooks: true,
    hasBookOrder: true,
    bookConflicts: [bookConflict],
    sessions: [session],
    freeSessionDates: ['2099-01-16T19:00:00'],
    characters: [character],
    statblocks: [statblock],
    encounters: [encounter],
    articles: campaignArticles,
    npcs: npcSummaries,
    sceneTransitions,
    worldArticles: [summary(wikiArticle)],
    linkTargets: [
      ...[wikiArticle, campaignArticle, plot, arrivalScene, harbourScene].map(articleTarget),
      linkTarget('CHARACTER', character.id, character.name, null, false),
      linkTarget('STATBLOCK', statblock.id, statblock.name, null, false),
    ],
    compendiumLinkTargets: [
      {
        __typename: 'CompendiumLinkTarget',
        entryId: compendiumEntry.id,
        replacedIds: [],
        type: compendiumEntry.type,
        name: compendiumEntry.name,
      },
    ],
  },
  character,
  statblock: { ...statblock, npcs: [summary(campaignArticle)] },
  world: {
    ...world,
    campaigns: [campaign],
    guestCampaigns: [],
    articles: [summary(wikiArticle)],
    linkTargets: [articleTarget(wikiArticle)],
  },
  node: wikiArticle,
  rulePlugin: smokeRulePlugin,
  compendiumEntries: {
    __typename: 'CompendiumEntriesConnection',
    totalCount: 1,
    nodes: [compendiumEntry],
    edges: [{ __typename: 'CompendiumEntriesEdge', cursor: 'MA==', node: compendiumEntry }],
    pageInfo: { __typename: 'PageInfo', endCursor: 'MA==', hasNextPage: false },
  },
  compendiumFilters: {
    __typename: 'CompendiumFilters',
    types: compendiumTypes.map((type, index) => ({ __typename: 'CompendiumType', type, count: 1 + index * 97 })),
    facets: [],
  },
  compendiumEntriesByIds: [compendiumEntry],
  readableBooks: [
    {
      __typename: 'ReadableBook',
      bookId: book.id,
      name: book.name,
      isLicensed: true,
      license: 'proprietary',
      attribution: null,
      chapters: readableChapters,
    },
    {
      __typename: 'ReadableBook',
      bookId: openBookId,
      name: 'Smoke Free Rules',
      isLicensed: false,
      license: 'CC-BY-4.0',
      attribution: 'Invented for the [smoke tests](https://example.com/smoke-rules) and available under CC BY 4.0.',
      chapters: readableChapters,
    },
  ],
  bookSection: {
    __typename: 'BookSection',
    bookId: book.id,
    chapterId: 'basics',
    sectionId: 'legal',
    chapterTitle: 'Basics',
    title: 'Legal',
    text: [
      'See the [bandit](entry:dnd-2024:monster:smoke-bandit) and [dice](section:basics/rolling).',
      ...['## License', '### Attribution', '## Trademarks'].flatMap((heading) => [heading, sectionParagraph]),
    ].join('\n\n'),
    language: 'en',
    page: 2,
    images: [],
    previous: sectionLink,
    next: null,
  },
};

const playerCampaign = {
  ...smokeGraphQLData.campaign,
  viewerRole: 'PLAYER',
  viewerCanEdit: false,
  viewerCanDelete: false,
  articles: [plot, arrivalScene].map(summary),
  npcs: [],
  sceneTransitions: [],
  linkTargets: [plot, arrivalScene].map(articleTarget),
};

export const smokePlayerData = {
  ...smokeGraphQLData,
  myCampaigns: [playerCampaign],
  campaign: playerCampaign,
};

export const smokePlayerNodes: Record<string, unknown> = Object.fromEntries(
  [playerCampaign, plot, { ...arrivalScene, transitions: [] }].map((node) => [
    node.id,
    { ...node, viewerCanEdit: false },
  ]),
);
