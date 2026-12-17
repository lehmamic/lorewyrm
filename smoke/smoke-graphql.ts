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

export const smokeIds = { world: world.id, campaign: campaign.id };

export const smokeGraphQLData = {
  apiVersion: '1.0.0',
  myCampaigns: [campaign],
  myWorlds: [world],
  ruleSystems: [ruleSystem],
  campaign,
  world: { ...world, campaigns: [campaign] },
};
