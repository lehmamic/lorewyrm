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
  },
  {
    __typename: `${kind}Member`,
    userId: 'smoke-other-id',
    displayName: 'Aria',
    email: 'aria@example.com',
    role: otherRole,
    isViewer: false,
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
  members: members('World', 'OWNER', 'CONTRIBUTOR'),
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
};

const character = {
  __typename: 'Character',
  id: 'smoke-character',
  campaignId: campaign.id,
  ruleSystemId: ruleSystem.id,
  name: 'Mira',
  status: 'DRAFT',
  state: null,
  draft: {
    __typename: 'WorkflowDraft',
    workflowId: 'create',
    stepId: 'choices',
    state: JSON.stringify({
      systemId: ruleSystem.id,
      level: 1,
      values: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
      choices: {},
      entries: [{ id: 'dnd-2024:class:fighter' }, { id: 'dnd-2024:background:soldier' }],
    }),
  },
  viewerCanEdit: true,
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
  category: 'SETTLEMENT',
  parentId: null as string | null,
  order: null as number | null,
  status: 'CANON',
  summary: 'A harbour town in the fog.',
  content: '## Harbour\n\nFish, fog and **smugglers**.',
  viewerCanEdit: true,
  isCampaignArticle: false,
  references: [] as unknown[],
};

const campaignArticle = {
  ...wikiArticle,
  id: 'smoke-campaign-article',
  name: 'Captain Vex',
  category: 'PERSON',
  status: 'DRAFT',
  summary: 'Smuggler queen.',
  isCampaignArticle: true,
  references: [
    {
      __typename: 'ArticleReference',
      field: 'residence',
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

const book = { __typename: 'Book', id: 'dnd-2024:smoke-book', systemId: 'dnd-2024', name: 'Smoke Handbook' };

const campaignBook = {
  __typename: 'CampaignBook',
  id: `${campaign.id}:${book.id}`,
  bookId: book.id,
  name: book.name,
  isOpen: true,
  unlockedByViewer: true,
  viewerCanUnlock: true,
};

const bookOwner = {
  __typename: 'BookOwner',
  id: 'smoke-owner',
  displayName: 'Smoke Test',
  email: 'smoke@example.com',
  bookIds: [book.id],
};

export const smokeIds = {
  world: world.id,
  campaign: campaign.id,
  character: character.id,
  wikiArticle: wikiArticle.id,
  campaignArticle: campaignArticle.id,
  invitation: invitation.token,
};

export const smokeGraphQLData = {
  apiVersion: '1.0.0',
  myCampaigns: [campaign],
  myWorlds: [world],
  ruleSystems: [ruleSystem],
  myInvitations: [invitation],
  invitation,
  knownPeople: [{ __typename: 'KnownPerson', userId: 'smoke-known-id', displayName: 'Cleo' }],
  viewer: { __typename: 'User', id: 'smoke-viewer', isAdministrator: true },
  books: [book],
  bookOwners: {
    __typename: 'BookOwnersConnection',
    totalCount: 1,
    edges: [{ __typename: 'BookOwnersEdge', cursor: 'MA==', node: bookOwner }],
    pageInfo: { __typename: 'PageInfo', endCursor: 'MA==', hasNextPage: false },
  },
  campaign: {
    ...campaign,
    books: [campaignBook],
    characters: [character],
    articles: [summary(campaignArticle)],
    worldArticles: [summary(wikiArticle)],
  },
  character,
  world: { ...world, campaigns: [campaign], articles: [summary(wikiArticle)] },
  node: wikiArticle,
};
