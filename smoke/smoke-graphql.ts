const appearance = (color: string) => ({ __typename: 'Appearance', color, coverImageId: null });

const ruleSystem = {
  __typename: 'RuleSystem',
  id: 'dnd-2024',
  name: 'D&D 2024',
  status: 'ACTIVE',
  officialSettings: ['Eberron'],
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

export const smokeIds = {
  world: world.id,
  campaign: campaign.id,
  wikiArticle: wikiArticle.id,
  campaignArticle: campaignArticle.id,
};

export const smokeGraphQLData = {
  apiVersion: '1.0.0',
  myCampaigns: [campaign],
  myWorlds: [world],
  ruleSystems: [ruleSystem],
  campaign: { ...campaign, articles: [summary(campaignArticle)], worldArticles: [summary(wikiArticle)] },
  world: { ...world, campaigns: [campaign], articles: [summary(wikiArticle)] },
  node: wikiArticle,
};
