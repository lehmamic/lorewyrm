import type { GraphQLResponse } from 'relay-runtime';
import { vi } from 'vitest';

import type { FetchGraphQL, GraphQLRequest } from '../relay/create-relay-environment';
import { compendiumQueries, type EntryFixture, entryFixture } from './compendium-fixtures';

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
    maxStartLevel: 1,
  },
  {
    __typename: 'RuleSystem',
    id: 'mausritter',
    name: 'Mausritter',
    status: 'PLANNED',
    officialSettings: [],
    maxStartLevel: 1,
  },
];

export function memberFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    userId: 'user-1',
    displayName: 'Mira Stone' as string | null,
    email: 'mira@example.com' as string | null,
    role: 'GAME_MASTER',
    isViewer: true,
    isInherited: false,
    campaigns: [] as { campaignId: string; name: string }[],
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
    linkTargets: [] as unknown[],
    ...overrides,
  };
}

export function campaignFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Campaign',
    ruleOptions: [] as { optionId: string; isEnabled: boolean }[],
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
    isRhythmChosen: false,
    appearance: appearance('INDIGO'),
    membership: membershipFixture('Campaign'),
    books: [] as unknown[],
    hasImportedBooks: true,
    hasBookOrder: false,
    bookConflicts: [] as unknown[],
    rulePlugin: null as Record<string, unknown> | null,
    rulePluginNeedsClientUpdate: false,
    ruleSystemMajor: 1,
    pendingRuleSystemUpgrade: null as Record<string, unknown> | null,
    characters: [] as CharacterFixture[],
    sessions: [] as SessionFixture[],
    freeSessionDates: [] as string[],
    statblocks: [] as StatblockFixture[],
    linkTargets: [] as unknown[],
    compendiumLinkTargets: [] as unknown[],
    encounters: [] as EncounterFixture[],
    story: [] as StorySessionFixture[],
    storyCharacters: [] as { __typename: string; characterId: string; name: string }[],
    ...overrides,
  };
}

export type SessionFixture = ReturnType<typeof sessionFixture>;

export function voterFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return { __typename: 'SessionVoter', userId: 'user-2', displayName: 'Ada', isViewer: false, ...overrides };
}

export function proposalFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'DateProposal',
    proposalId: 'proposal-1',
    date: '2027-01-08T19:00:00',
    proposedBy: null as ReturnType<typeof voterFixture> | null,
    votes: [] as { __typename: string; userId: string; vote: string }[],
    ...overrides,
  };
}

export function sessionPlanFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'SessionPlan',
    startScene: null as Record<string, unknown> | null,
    expectedScenes: [] as Record<string, unknown>[],
    prepTasks: [] as Record<string, unknown>[],
    guestWorld: null as Record<string, unknown> | null,
    ...overrides,
  };
}

export type SessionNpcFixture = { __typename: 'SessionNpc'; sceneId: string; npcId: string; name: string };

export type LootMarkFixture = {
  __typename: 'LootMark';
  fighterId: string;
  entryId: string | null;
  text: string | null;
  number: number;
  rolls: number[];
  isHandedOut: boolean;
  characterId: string | null;
};

type SessionFightFixture = Record<string, unknown> & {
  encounterId: string;
  fighters: Record<string, unknown>[];
  removedFighters: Record<string, unknown>[];
  lootMarks: LootMarkFixture[];
};

export function sessionRunFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'SessionRun',
    path: [] as Record<string, unknown>[],
    notes: '',
    fights: [] as SessionFightFixture[],
    npcs: [] as SessionNpcFixture[],
    absentCharacterIds: [] as string[],
    ...overrides,
  };
}

export function sessionLogFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'SessionLog',
    id: 'log-1',
    kind: 'GAME_MASTER',
    text: 'The bridge fell.',
    secret: null as string | null,
    isReleased: false,
    isSecretReleased: null as boolean | null,
    viewerCanEdit: true,
    createdAt: '2026-12-05T08:00:00Z',
    author: { __typename: 'SessionLogAuthor', displayName: 'Hanna', isViewer: true },
    character: null as { __typename: string; characterId: string; name: string } | null,
    ...overrides,
  };
}

export type StorySessionFixture = ReturnType<typeof storySessionFixture>;

export function storyEntryFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'StoryEntry',
    logId: 'log-1',
    kind: 'GAME_MASTER',
    text: 'The bridge fell.',
    secret: null as string | null,
    isReleased: false,
    isSecretReleased: null as boolean | null,
    createdAt: '2026-12-05T08:00:00Z',
    author: { __typename: 'SessionLogAuthor', displayName: 'Hanna', isViewer: false },
    character: null as { __typename: string; characterId: string; name: string } | null,
    ...overrides,
  };
}

export function storySessionFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'StorySession',
    sessionId: 'session-1',
    title: 'Session 1',
    date: '2026-12-05T19:00:00' as string | null,
    entries: [storyEntryFixture()],
    ...overrides,
  };
}

// Newest first, as the server answers without `oldestFirst`.
function storyConnectionOf(sessions: readonly StorySessionFixture[], variables: Record<string, unknown>) {
  const { kind, characterId } = variables;
  const matching = sessions.filter(
    ({ entries }) =>
      (!kind && !characterId) ||
      entries.some(
        (entry) => (!kind || entry.kind === kind) && (!characterId || entry.character?.characterId === characterId),
      ),
  );
  const ordered = variables.oldestFirst ? matching.toReversed() : matching;
  const start = variables.cursor ? Number(variables.cursor) + 1 : 0;
  const end = start + ((variables.count as number | undefined) ?? 10);

  return {
    __typename: 'StoryConnection',
    edges: ordered
      .slice(start, end)
      .map((node, index) => ({ __typename: 'StoryEdge', cursor: String(start + index), node })),
    pageInfo: { __typename: 'PageInfo', endCursor: String(end - 1), hasNextPage: end < ordered.length },
  };
}

export function newSessionLogFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'NewSessionLog',
    logId: 'log-1',
    kind: 'DIARY',
    text: 'The **bridge** fell.',
    sharedSince: '2026-12-05T08:00:00Z',
    author: { __typename: 'SessionLogAuthor', displayName: 'Mira Stone' },
    character: null as { __typename: string; name: string } | null,
    sessionId: 'session-1',
    sessionTitle: 'Session 1',
    campaign: { __typename: 'SessionCampaign', campaignId: 'campaign-1', name: 'The Sunken Crown' },
    ...overrides,
  };
}

export function sessionFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Session',
    id: 'session-1',
    title: 'Session 1',
    status: 'DRAFT',
    date: null as string | null,
    calendarFile: null as string | null,
    campaign: { __typename: 'SessionCampaign', campaignId: 'campaign-1', name: 'The Sunken Crown' },
    proposals: [] as ReturnType<typeof proposalFixture>[],
    voters: [] as ReturnType<typeof voterFixture>[],
    canReopenPoll: false,
    viewerCanEdit: true,
    viewerCanVote: false,
    plan: sessionPlanFixture() as ReturnType<typeof sessionPlanFixture> | null,
    run: sessionRunFixture() as ReturnType<typeof sessionRunFixture> | null,
    logs: [] as ReturnType<typeof sessionLogFixture>[],
    ...overrides,
  };
}

export type NotificationFixture = ReturnType<typeof notificationFixture>;

export function notificationFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Notification',
    id: 'notification-1',
    kind: 'POLL_OPENED',
    actorName: 'Hanna' as string | null,
    date: null as string | null,
    createdAt: '2026-12-01T09:00:00Z',
    isRead: false,
    campaign: { __typename: 'SessionCampaign', campaignId: 'campaign-1', name: 'The Sunken Crown' },
    session: { __typename: 'NotificationSession', sessionId: 'session-1', title: 'Session 1', isDeleted: false },
    character: null as { __typename: string; characterId: string; name: string | null; isDeleted: boolean } | null,
    ...overrides,
  };
}

export type EncounterFixture = ReturnType<typeof encounterFixture>;

export function encounterRatingFixture(rating = 'moderate', value = 250) {
  return {
    __typename: 'EncounterRating',
    issue: null as string | null,
    opponents: [] as string[],
    difficulty: {
      __typename: 'EncounterDifficulty',
      rating,
      value,
      thresholds: [
        { __typename: 'DifficultyThreshold', rating: 'low', value: 200 },
        { __typename: 'DifficultyThreshold', rating: 'moderate', value: 300 },
        { __typename: 'DifficultyThreshold', rating: 'high', value: 400 },
      ],
    } as Record<string, unknown> | null,
  };
}

export function combatantFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Combatant',
    id: 'combatant-1',
    name: 'Harbour Guard',
    entryId: null as string | null,
    statblockId: 'statblock-1' as string | null,
    npcId: null as string | null,
    side: 'ENEMY',
    quantity: 1,
    loot: [] as {
      __typename: string;
      entryId: string | null;
      text: string | null;
      count?: number;
      carriers: number | null;
    }[],
    ...overrides,
  };
}

export function encounterCharacterFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'EncounterCharacter',
    characterId: 'character-1',
    name: 'Mira' as string | null,
    level: 3,
    status: 'ACTIVE',
    takesPart: true,
    ...overrides,
  };
}

export function encounterSceneFixture(articleId: string, name: string) {
  return { __typename: 'EncounterScene', articleId, name };
}

export function hazardFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Hazard',
    id: 'hazard-1',
    name: 'Snapping line',
    entryId: 'rope-warden:snare:snapping-line',
    quantity: 1,
    note: null as string | null,
    initiative: null as number | null,
    level: null as number | null,
    ...overrides,
  };
}

export function encounterFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Encounter',
    id: 'encounter-1',
    campaignId: 'campaign-1',
    title: 'Ambush at the docks',
    combatants: [] as ReturnType<typeof combatantFixture>[],
    party: [] as ReturnType<typeof encounterCharacterFixture>[],
    hazards: [] as ReturnType<typeof hazardFixture>[],
    usesActiveParty: true,
    isPlayed: false,
    scenes: [] as ReturnType<typeof encounterSceneFixture>[],
    session: null as { __typename: string; sessionId: string; title: string } | null,
    rating: encounterRatingFixture() as ReturnType<typeof encounterRatingFixture> | null,
    ...overrides,
  };
}

export function noVitalsFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'NpcVitals',
    maximumHitPoints: null as number | null,
    damage: 0,
    temporaryHitPoints: 0,
    conditions: [] as Record<string, unknown>[],
    ...overrides,
  };
}

export type StatblockFixture = ReturnType<typeof statblockFixture>;

export function statblockFixture(overrides: Partial<Record<string, unknown>> = {}) {
  const data = (overrides.data as string | undefined) ?? '{}';

  return {
    __typename: 'Statblock',
    id: 'statblock-1',
    campaignId: 'campaign-1',
    name: 'Harbour Guard',
    data,
    notes: null as string | null,
    stateVersion: '1.0.0',
    migrationHold: null as Record<string, unknown> | null,
    copiedFromEntryId: null as string | null,
    baseEntryId: null as string | null,
    baseStatblockId: null as string | null,
    view: {
      __typename: 'StatblockView',
      data,
      baseData: null as string | null,
      baseName: null as string | null,
      isBaseAvailable: true,
      summary: 'CR 1/2 · 100 XP' as string | null,
    },
    ...overrides,
  };
}

export type CharacterFixture = ReturnType<typeof characterFixture>;

export function workflowDraftFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'WorkflowDraft',
    workflowId: 'create',
    stepId: 'class',
    kept: null as string | null,
    previousLevel: null as string | null,
    state: JSON.stringify({ systemId: 'dnd-2024', level: 1, values: {}, choices: {}, entries: [] }),
    ...overrides,
  };
}

export function ownerFixture(userId = 'user-1', displayName = 'Mira Stone') {
  return { __typename: 'CharacterOwner', userId, displayName };
}

export function characterCampaignFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'CharacterCampaign',
    campaignId: 'campaign-1',
    name: 'The Sunken Crown' as string | null,
    viewerCanOpen: true,
    ...overrides,
  };
}

export function assignmentFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'CampaignAssignment',
    campaign: characterCampaignFixture(),
    assignedAt: '2026-11-02T09:00:00Z',
    endedAt: null as string | null,
    ...overrides,
  };
}

export function characterImagesFixture(avatarImageId: string | null = null, coverImageId: string | null = null) {
  return { __typename: 'CharacterImages', avatarImageId, coverImageId };
}

export type CharacterSecretFixture = ReturnType<typeof characterSecretFixture>;

export function characterSecretFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'CharacterSecret',
    id: 'secret-1',
    title: 'The oath',
    text: 'Sworn to the **drowned** queen.' as string | null,
    isReleased: false,
    viewerIsAuthor: true,
    viewerCanRelease: true,
    ...overrides,
  };
}

export function characterFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Character',
    id: 'character-1',
    ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'D&D 2024' },
    rulePlugin: null as Record<string, unknown> | null,
    rulePluginNeedsClientUpdate: false,
    stateVersion: '1.0.0',
    migrationHold: null as Record<string, unknown> | null,
    pendingRuleSystemUpgrade: null as Record<string, unknown> | null,
    isCalculationOutdated: false,
    owner: ownerFixture() as ReturnType<typeof ownerFixture> | null,
    currentCampaign: characterCampaignFixture() as ReturnType<typeof characterCampaignFixture> | null,
    assignments: [assignmentFixture()],
    origin: null as Record<string, unknown> | null,
    // The player of a character may always change it
    viewerIsOwner: overrides.viewerCanEdit !== false,
    viewerCanChangeOwner: false,
    viewerIsGameMaster: false,
    name: null as string | null,
    aliases: [] as string[],
    status: 'DRAFT',
    state: null as string | null,
    draft: workflowDraftFixture() as ReturnType<typeof workflowDraftFixture> | null,
    play: null as string | null,
    additions: [] as Record<string, unknown>[],
    ruleOptions: [] as { optionId: string; isEnabled: boolean }[],
    viewerCanChangeAdditions: false,
    keptChoices: null as string | null,
    calculation: null as Record<string, unknown> | null,
    lockedOptions: [] as Record<string, unknown>[],
    secrets: [] as CharacterSecretFixture[],
    npcArticleId: null as string | null,
    isCompanion: false,
    companionArticleId: null as string | null,
    npcReturnRequestedAt: null as string | null,
    viewerCanMakeNpc: false,
    images: characterImagesFixture(),
    viewerCanEdit: true,
    ...overrides,
  };
}

export type BookOwnerFixture = ReturnType<typeof bookOwnerFixture>;

export function bookFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'Book',
    id: 'dnd-2024:phb-2024',
    systemId: 'dnd-2024',
    ruleSystemName: 'D&D 2024',
    name: "Player's Handbook",
    isLicensed: true,
    version: '1.2.0',
    entryCount: 1200,
    ownerCount: 0,
    ownerNames: [] as string[],
    coverImageId: null as string | null,
    hasText: true,
    ...overrides,
  };
}

export const booksFixture = [bookFixture(), bookFixture({ id: 'dnd-2024:mm-2024', name: 'Monster Manual' })];

export function bookOwnerFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'BookOwner',
    id: 'owner-1',
    displayName: 'Ada',
    email: 'ada@example.com',
    bookIds: [] as string[],
    ...overrides,
  };
}

export function campaignBookFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'CampaignBook',
    id: 'campaign-1:dnd-2024:phb-2024',
    bookId: 'dnd-2024:phb-2024',
    name: "Player's Handbook",
    published: null as string | null,
    isOpen: false,
    unlockedByViewer: false,
    viewerCanUnlock: true,
    ...overrides,
  };
}

export function migrationRunFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    __typename: 'MigrationRun',
    id: 'run-1',
    ruleSystemId: 'dnd-2024',
    ruleSystemName: 'D&D 2024',
    targetVersion: '1.1.0',
    trigger: 'INSTALL',
    status: 'COMPLETED',
    campaignName: null as string | null,
    counts: { __typename: 'MigrationCounts', migrated: 12, failed: 1, waiting: 0, reverted: 0, changedSince: 0 },
    createdAt: '2026-12-01T09:00:00Z',
    finishedAt: '2026-12-01T09:01:00Z' as string | null,
    backupsUntil: '2026-12-31T09:01:00Z' as string | null,
    revertedAt: null as string | null,
    canBeTakenBack: true,
    replacements: [] as { __typename: string; from: string; to: string }[],
    causeName: null as string | null,
    ...overrides,
  };
}

export type ArticleFixture = ReturnType<typeof articleFixture>;

export function assignedNpcFixture(npcId: string, name: string, sourceId: string, sourceName: string) {
  return {
    __typename: 'AssignedNpc',
    npcId,
    name,
    role: null as string | null,
    summary: null as string | null,
    sourceId,
    sourceName,
  };
}

type AssignedNpcFixture = ReturnType<typeof assignedNpcFixture>;

export function articleFixture(overrides: Partial<Record<string, unknown>> = {}) {
  const article = {
    __typename: 'Article',
    id: 'article-1',
    name: 'Port Lantern',
    aliases: [] as string[],
    category: 'SETTLEMENT',
    parentId: null as string | null,
    order: null as number | null,
    status: 'DRAFT',
    summary: null as string | null,
    content: null as string | null,
    role: null as string | null,
    language: 'en',
    languages: ['en'],
    texts: [] as unknown[],
    searchTexts: [] as string[],
    viewerCanEdit: true,
    isCampaignArticle: false,
    npc: null as Record<string, unknown> | null,
    companion: null as Record<string, unknown> | null,
    references: [] as unknown[],
    transitions: [] as TransitionFixture[],
    appearsIn: null as Record<string, unknown> | null,
    assignedNpcs: [] as AssignedNpcFixture[],
    playedAt: null as string | null,
    ...overrides,
  };
  // Like the API: only the game master learns whether a plot or a scene of a campaign was played.
  const isTracked = article.isCampaignArticle && article.viewerCanEdit && ['PLOT', 'SCENE'].includes(article.category);

  return {
    ...article,
    isPlayed: 'isPlayed' in overrides ? (overrides.isPlayed as boolean | null) : isTracked ? false : null,
  };
}

type TransitionFixture = { __typename: 'SceneTransition'; condition: string | null; target: { articleId: string } };

export function transitionFixture(target: ArticleFixture, condition: string | null = null): TransitionFixture {
  return { __typename: 'SceneTransition', condition, target: articleSummary(target) };
}

function sceneLinksOf(articles: readonly ArticleFixture[]) {
  return articles.flatMap((article) =>
    article.transitions.map(({ condition, target }) => ({
      __typename: 'SceneLink',
      sourceId: article.id,
      targetId: target.articleId,
      condition,
    })),
  );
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
    searchTexts: article.searchTexts,
    isCampaignArticle: article.isCampaignArticle,
    isPlayed: article.isPlayed,
    playedAt: article.playedAt,
  };
}

function npcSummary(article: ArticleFixture, articles: ArticleFixture[]) {
  const parent = articles.find(({ id }) => id === article.parentId);
  const nameOf = (field: string) =>
    (article.references as { field: string; target: { name: string } }[]).find((reference) => reference.field === field)
      ?.target.name ?? null;

  return {
    __typename: 'NpcSummary',
    articleId: article.id,
    name: article.name,
    summary: article.summary,
    status: article.status,
    role: article.role,
    faction: nameOf('faction'),
    location: nameOf('location'),
    searchTexts: article.searchTexts,
    parent: parent ? { __typename: 'NpcParent', articleId: parent.id, name: parent.name } : null,
  };
}

export function compendiumEntryFixture(overrides: Partial<Record<string, unknown>> = {}): EntryFixture {
  return entryFixture({
    id: 'monster:bandit',
    name: 'Bandit',
    type: 'monster',
    description: 'A **rough** outlaw.',
    sources: [{ __typename: 'CompendiumEntrySource', source: 'SRD 5.2', kind: 'srd', page: 344 }],
    data: null,
    facets: [],
    ...overrides,
  });
}

type MutationResult = Record<string, unknown> | undefined;
type MutationHandler = (name: string, variables: Record<string, unknown>) => MutationResult | Promise<MutationResult>;

export type FixtureApiOptions = {
  worlds?: WorldFixture[];
  campaigns?: CampaignFixture[];
  characters?: CharacterFixture[];
  articles?: ArticleFixture[];
  compendium?: EntryFixture[];
  invitations?: ReturnType<typeof invitationFixture>[];
  newSessionLogs?: ReturnType<typeof newSessionLogFixture>[];
  notifications?: NotificationFixture[];
  guestCampaigns?: CampaignFixture[];
  knownPeople?: { userId: string; displayName: string }[];
  books?: ReturnType<typeof bookFixture>[];
  bookOwners?: BookOwnerFixture[];
  isAdministrator?: boolean;
  preferences?: {
    theme: string | null;
    locale: string | null;
    studioHintDismissed: boolean | null;
    measurementSystem: string | null;
    paperFormat: string | null;
    mutedMails?: string[];
  };
  onMutation?: MutationHandler;
  onQuery?: (name: string, variables: Record<string, unknown>) => Record<string, unknown>;
};

function operationName(query: string): { kind: string; name: string } {
  const match = /^\s*(query|mutation)\s+(\w+)/.exec(query);

  return { kind: match?.[1] ?? 'query', name: match?.[2] ?? '' };
}

// A literal argument is in the text of the query only, a server reads it like a variable.
function withLiterals(query: string, variables: Record<string, unknown>): Record<string, unknown> {
  return query.includes('hideUnlisted: true') ? { ...variables, hideUnlisted: true } : variables;
}

const preferencesSaved = { updateMyPreferences: { preferences: null, errors: null } };

export function createFixtureApi({
  worlds = [],
  campaigns = [],
  characters = [],
  articles = [],
  compendium = [],
  invitations = [],
  newSessionLogs = [],
  notifications = [],
  guestCampaigns = [],
  knownPeople = [],
  books = booksFixture,
  bookOwners = [],
  isAdministrator = false,
  preferences = {
    theme: 'DARK',
    locale: 'en',
    studioHintDismissed: null,
    measurementSystem: null,
    paperFormat: null,
  },
  onMutation,
  onQuery,
}: FixtureApiOptions = {}) {
  return vi.fn<FetchGraphQL>(async ({ query, variables }: GraphQLRequest): Promise<GraphQLResponse> => {
    const { kind, name } = operationName(query);

    if (kind === 'mutation') {
      return { data: (await onMutation?.(name, variables)) ?? preferencesSaved } as GraphQLResponse;
    }

    const search = ((variables.search as string | null | undefined) ?? '').toLowerCase();
    const owners = bookOwners
      .filter((owner) => `${owner.displayName} ${owner.email}`.toLowerCase().includes(search))
      .filter((owner) => !variables.bookId || owner.bookIds.includes(variables.bookId as string));
    const start = variables.cursor ? Number(variables.cursor) + 1 : 0;
    const end = start + ((variables.count as number | undefined) ?? 20);
    const id = variables.id as string | undefined;
    const world = worlds.find((candidate) => candidate.id === id);
    const campaignsOf = (worldId: string) => campaigns.filter((campaign) => campaign.world.worldId === worldId);
    const campaign = campaigns.find((candidate) => candidate.id === (variables.campaignId ?? id));
    const allCharacters = [...characters, ...campaigns.flatMap((candidate) => candidate.characters)];
    const character = allCharacters.find((candidate) => candidate.id === variables.characterId);
    const wiki = articles.filter((article) => !article.isCampaignArticle).map(articleSummary);
    const secrets = articles.filter((article) => article.isCampaignArticle).map(articleSummary);

    const npcs = articles.filter((article) => article.isCampaignArticle && article.category === 'PERSON');
    const statblock = campaigns.flatMap(({ statblocks }) => statblocks).find((candidate) => candidate.id === id);
    const usersOf = (statblockId: string) =>
      npcs.filter(({ npc }) => (npc?.statblock as { statblockId?: string } | null)?.statblockId === statblockId);

    const findEntries = () => {
      const { types, tags, anyTags } = variables as Partial<Record<'types' | 'tags' | 'anyTags', string[] | null>>;
      return compendium.filter(
        (entry) =>
          entry.name.toLowerCase().includes(search) &&
          (!types?.length || types.includes(entry.type)) &&
          (!tags || tags.every((tag) => entry.tags.includes(tag))) &&
          (!anyTags || anyTags.some((tag) => entry.tags.includes(tag))) &&
          (!variables.onlyRollTables || entry.rollTable !== null),
      );
    };

    const withStory = <T extends { story?: StorySessionFixture[] }>(found: T) =>
      found.story ? { ...found, story: storyConnectionOf(found.story, variables) } : found;

    return {
      data: {
        apiVersion: '1.2.3',
        myCampaigns: campaigns.map((candidate) => ({ ...candidate, articles: secrets })),
        myWorlds: worlds.map((candidate) => ({ ...candidate, articles: wiki })),
        myCharacters: allCharacters.filter((candidate) => candidate.viewerIsOwner),
        mySessions: campaigns.flatMap((candidate) => candidate.sessions),
        notificationCenter: {
          __typename: 'NotificationCenter',
          totalCount: notifications.length,
          unreadCount: notifications.filter(({ isRead }) => !isRead).length,
          notifications: notifications.slice(0, end),
        },
        ruleSystems: ruleSystemsFixture,
        myPreferences: { __typename: 'UserPreferences', mutedMails: [], ...preferences },
        newSessionLogs,
        myInvitations: invitations.filter((invitation) => !invitation.viewerIsMember),
        invitation: invitations.find((invitation) => invitation.token === variables.token) ?? null,
        knownPeople: knownPeople.map((person) => ({ __typename: 'KnownPerson', ...person })),
        campaign: campaign
          ? {
              ...withStory(campaign),
              characters: campaign.characters.filter(
                (candidate) => candidate.currentCampaign?.campaignId === campaign.id,
              ),
              articles: secrets,
              npcs: npcs.map((npc) => npcSummary(npc, articles)),
              worldArticles: wiki,
              sceneTransitions: sceneLinksOf(articles),
            }
          : null,
        character: character ?? null,
        encounter:
          campaigns.flatMap((candidate) => candidate.encounters).find((candidate) => candidate.id === id) ?? null,
        statblock: statblock ? { ...statblock, npcs: usersOf(statblock.id).map(articleSummary) } : null,
        world: world ? { ...world, campaigns: campaignsOf(world.id), guestCampaigns, articles: wiki } : null,
        node:
          name === 'loadSceneLinksQuery' && campaign
            ? { ...campaign, sceneTransitions: sceneLinksOf(articles) }
            : ([
                ...articles,
                ...campaigns.map(withStory),
                ...campaigns.flatMap(({ sessions }) => sessions),
                ...worlds,
              ].find((candidate) => candidate.id === id) ?? null),
        nodes: ((variables.ids as string[] | undefined) ?? []).map(
          (nodeId) => articles.find((article) => article.id === nodeId) ?? null,
        ),
        compendiumEntries: {
          __typename: 'CompendiumEntriesConnection',
          nodes: findEntries(),
          totalCount: findEntries().length,
          edges: findEntries().map((node, index) => ({ cursor: String(index), node })),
          pageInfo: { __typename: 'PageInfo', endCursor: null, hasNextPage: false },
        },
        compendiumFilters: compendiumQueries(compendium)(name, variables).compendiumFilters,
        compendiumLinkTargets: campaign?.compendiumLinkTargets ?? [],
        compendiumEntriesByIds: compendium.filter((entry) =>
          [entry.id, ...entry.replacedIds].some((id) => (variables.ids as string[] | undefined)?.includes(id)),
        ),
        readableBooks: [],
        newEncounterParty: [],
        statblockTemplate: { __typename: 'StatblockTemplate', name: null, data: '{}' },
        rulePlugin:
          [...campaigns, ...allCharacters]
            .map(({ rulePlugin }) => rulePlugin)
            .find((plugin) => plugin?.systemId === variables.systemId && plugin?.version === variables.version) ?? null,
        viewer: { __typename: 'User', id: 'viewer-1', isAdministrator },
        books,
        bookOwners: {
          __typename: 'BookOwnersConnection',
          totalCount: owners.length,
          edges: owners.slice(start, end).map((owner, index) => ({ cursor: String(start + index), node: owner })),
          pageInfo: { __typename: 'PageInfo', endCursor: String(end - 1), hasNextPage: end < owners.length },
        },
        ...onQuery?.(name, withLiterals(query, variables)),
      },
    } as GraphQLResponse;
  });
}
