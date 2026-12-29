import type { GraphQLClient } from './graphql-client.ts';
import type { Language } from './language.ts';

export const articleCategories = [
  'GENERAL',
  'GEOGRAPHY',
  'SETTLEMENT',
  'BUILDING',
  'COUNTRY',
  'PERSON',
  'ORGANISATION',
  'SPECIES',
  'CULTURE',
  'RELIGION',
  'DEITY',
  'MYTH',
  'TRADITION',
  'LANGUAGE',
  'TITLE',
  'PROFESSION',
  'MILITARY',
  'FORMATION',
  'CONFLICT',
  'ITEM',
  'MATERIAL',
  'VEHICLE',
  'TECHNOLOGY',
  'SPELL',
  'NATURAL_LAW',
  'CONDITION',
  'DOCUMENT',
  'PROSE',
  'PLOT',
  'SESSION_REPORT',
  'SCENE',
] as const;
export type ArticleCategory = (typeof articleCategories)[number];

export const articleStatuses = ['DRAFT', 'STUB', 'READY', 'PUBLISHED', 'OUTDATED'] as const;
export type ArticleStatus = (typeof articleStatuses)[number];
export type ImportedArticleStatus = Exclude<ArticleStatus, 'PUBLISHED'>;

export type AppearanceColor = 'SLATE' | 'RED' | 'AMBER' | 'EMERALD' | 'TEAL' | 'SKY' | 'INDIGO' | 'VIOLET' | 'ROSE';

export type ArticleScope = { worldId: string } | { campaignId: string };

export type WorldEntry = { id: string; name: string; kind: string; viewerRole: string | null };

export type WorldDraft = { name: string; description: string | null; color: AppearanceColor };

export type RuleSystemEntry = { id: string; name: string; status: 'ACTIVE' | 'PLANNED' };

export type CampaignEntry = { id: string; name: string; viewerRole: string | null; world: { worldId: string } };

export type RhythmInput = {
  kind: 'BY_ARRANGEMENT' | 'WEEKLY' | 'MONTHLY';
  slots: { day: string; time: string; weeks: string[] }[];
};

export type CampaignDraft = {
  kind: 'CAMPAIGN' | 'ONE_SHOT';
  name: string;
  pitch: string | null;
  ruleSystemId: string;
  startLevel: number;
  party: { name: string | null; plannedPlayers: string[] };
  rhythm: RhythmInput;
  color: AppearanceColor;
};

export type ArticleEntry = {
  articleId: string;
  parentId: string | null;
  name: string;
  category: ArticleCategory;
  order: number | null;
  status: ArticleStatus;
  summary: string | null;
  sourceKey: string | null;
};

export type NpcTexts = {
  appearance: string | null;
  background: string | null;
  motivation: string | null;
  relationships: string | null;
  rumours: string | null;
  secret: string | null;
};

export type NpcStatblock = { entryId: string | null; statblockId: string | null; characterId?: string | null };

export type LootItem = { entryId: string | null; text: string | null };

export type NpcHoldings = { statblock: NpcStatblock | null; loot: LootItem[] };

export type NpcDetails = NpcTexts & NpcHoldings;

export type ArticleText = {
  language: string;
  name: string;
  aliases: string[];
  summary: string | null;
  role: string | null;
  content: string | null;
  npc: NpcTexts | null;
};

export type ArticleNames = { id: string; texts: Pick<ArticleText, 'language' | 'name'>[] };

export type CompendiumEntry = { id: string; restricted: boolean };

const formerReferenceFields: ReadonlySet<string> = new Set(['role', 'affiliation', 'residence']);

export type ArticleDetails = {
  id: string;
  texts: ArticleText[];
  references: { field: string; target: { articleId: string } }[];
  npc: NpcHoldings | null;
  transitions: { target: { articleId: string }; condition: string | null }[];
};

export type SceneTransitionInput = { targetId: string; condition: string | null };

export type ArticleCreation = {
  name: string;
  category: ArticleCategory;
  parentId: string | null;
  summary: string | null;
  sourceKey: string;
  language: Language;
};

export type ArticleUpdate = {
  id: string;
  language: Language;
  name: string;
  aliases?: string[];
  category: ArticleCategory;
  status?: ImportedArticleStatus;
  summary: string | null;
  content: string | null;
  parentId: string | null;
  role?: string;
  references: { field: string; targetId: string }[];
  npc?: NpcDetails;
};

export type StatblockEntry = {
  id: string;
  name: string;
  data: string;
  notes: string | null;
  baseEntryId: string | null;
  baseStatblockId: string | null;
  sourceKey: string | null;
};

export type StatblockCreation = Pick<StatblockEntry, 'name' | 'data' | 'notes'> & { sourceKey: string };

export type StatblockUpdate = Omit<StatblockEntry, 'sourceKey'>;

export type ImportApi = {
  locale(): Promise<string | null>;
  worlds(): Promise<WorldEntry[]>;
  createWorld(draft: WorldDraft): Promise<string>;
  ruleSystems(): Promise<RuleSystemEntry[]>;
  campaigns(): Promise<CampaignEntry[]>;
  createCampaign(worldId: string, draft: CampaignDraft): Promise<string>;
  articles(scope: ArticleScope): Promise<ArticleEntry[]>;
  articleDetails(ids: string[]): Promise<ArticleDetails[]>;
  articleNames(ids: string[]): Promise<ArticleNames[]>;
  createArticle(scope: ArticleScope, article: ArticleCreation): Promise<string>;
  updateArticle(article: ArticleUpdate): Promise<void>;
  setSceneTransitions(id: string, transitions: SceneTransitionInput[]): Promise<void>;
  reorderArticles(scope: ArticleScope, parentId: string | null, orderedIds: string[]): Promise<void>;
  statblocks(campaignId: string): Promise<StatblockEntry[]>;
  createStatblock(campaignId: string, statblock: StatblockCreation): Promise<string>;
  updateStatblock(statblock: StatblockUpdate): Promise<void>;
  compendiumEntries(campaignId: string | null, ids: string[]): Promise<CompendiumEntry[]>;
};

const articleFields = 'articles { articleId parentId name category order status summary sourceKey }';
const compendiumBatchSize = 200;
const errorFields = 'errors { ... on Error { message } }';

export function createImportApi(client: GraphQLClient): ImportApi {
  return {
    async locale() {
      const data = await client<{ myPreferences: { locale: string | null } }>('query { myPreferences { locale } }');
      return data.myPreferences.locale;
    },

    async worlds() {
      const data = await client<{ myWorlds: WorldEntry[] }>('query { myWorlds { id name kind viewerRole } }');
      return data.myWorlds;
    },

    async createWorld({ color, ...world }) {
      const data = await client<{ createWorld: { world: { id: string } } }>(
        `mutation($input: CreateWorldInput!) { createWorld(input: $input) { world { id } ${errorFields} } }`,
        { input: { world: { ...world, kind: 'OWN', appearance: { color } } } },
      );
      return data.createWorld.world.id;
    },

    async ruleSystems() {
      const data = await client<{ ruleSystems: RuleSystemEntry[] }>('query { ruleSystems { id name status } }');
      return data.ruleSystems;
    },

    async campaigns() {
      const data = await client<{ myCampaigns: CampaignEntry[] }>(
        'query { myCampaigns { id name viewerRole world { worldId } } }',
      );
      return data.myCampaigns;
    },

    async createCampaign(worldId, { color, ...campaign }) {
      const data = await client<{ createCampaign: { campaign: { id: string } } }>(
        `mutation($input: CreateCampaignInput!) { createCampaign(input: $input) { campaign { id } ${errorFields} } }`,
        { input: { ...campaign, worldId, appearance: { color } } },
      );
      return data.createCampaign.campaign.id;
    },

    async articles(scope) {
      const [field, id] = 'worldId' in scope ? ['world', scope.worldId] : ['campaign', scope.campaignId];
      const data = await client<{ scope: { articles: ArticleEntry[] } | null }>(
        `query($id: ID!) { scope: ${field}(id: $id) { ${articleFields} } }`,
        { id },
      );
      if (!data.scope) {
        throw new Error(`The ${field} was not found on the server.`);
      }
      return data.scope.articles;
    },

    async articleDetails(ids) {
      const data = await client<{ nodes: (ArticleDetails | null)[] }>(
        `query($ids: [ID!]!) {
          nodes(ids: $ids) {
            ... on Article {
              id
              texts {
                language name aliases summary role content
                npc { appearance background motivation relationships rumours secret }
              }
              references { field target { articleId } }
              npc {
                statblock { entryId statblockId characterId }
                loot { entryId text }
              }
              transitions { condition target { articleId } }
            }
          }
        }`,
        { ids },
      );
      return data.nodes
        .filter((article) => article !== null)
        .map((article) => ({
          ...article,
          references: article.references.filter(({ field }) => !formerReferenceFields.has(field)),
        }));
    },

    async articleNames(ids) {
      const data = await client<{ nodes: (ArticleNames | null)[] }>(
        'query($ids: [ID!]!) { nodes(ids: $ids) { ... on Article { id texts { language name } } } }',
        { ids },
      );
      return data.nodes.filter((article) => article !== null);
    },

    async createArticle(scope, article) {
      const data = await client<{ createArticle: { article: { id: string } } }>(
        `mutation($input: CreateArticleInput!) { createArticle(input: $input) { article { id } ${errorFields} } }`,
        { input: { ...scope, ...article } },
      );
      return data.createArticle.article.id;
    },

    async updateArticle(article) {
      await client(
        `mutation($input: UpdateArticleInput!) { updateArticle(input: $input) { article { id } ${errorFields} } }`,
        { input: article },
      );
    },

    async setSceneTransitions(id, transitions) {
      await client(
        `mutation($input: SetSceneTransitionsInput!) {
          setSceneTransitions(input: $input) { article { id } ${errorFields} }
        }`,
        { input: { id, transitions } },
      );
    },

    async reorderArticles(scope, parentId, orderedIds) {
      await client(
        `mutation($input: ReorderArticlesInput!) {
          reorderArticles(input: $input) { articles { articleId } ${errorFields} }
        }`,
        { input: { ...scope, parentId, orderedIds } },
      );
    },

    async statblocks(campaignId) {
      const data = await client<{ campaign: { statblocks: StatblockEntry[] } | null }>(
        `query($id: ID!) {
          campaign(id: $id) { statblocks { id name data notes baseEntryId baseStatblockId sourceKey } }
        }`,
        { id: campaignId },
      );
      if (!data.campaign) {
        throw new Error('The campaign was not found on the server.');
      }
      return data.campaign.statblocks;
    },

    async createStatblock(campaignId, statblock) {
      const data = await client<{ createStatblock: { statblock: { id: string } } }>(
        `mutation($input: CreateStatblockInput!) { createStatblock(input: $input) { statblock { id } ${errorFields} } }`,
        { input: { campaignId, ...statblock } },
      );
      return data.createStatblock.statblock.id;
    },

    async updateStatblock(statblock) {
      await client(
        `mutation($input: UpdateStatblockInput!) { updateStatblock(input: $input) { statblock { id } ${errorFields} } }`,
        { input: statblock },
      );
    },

    async compendiumEntries(campaignId, ids) {
      const entries: CompendiumEntry[] = [];
      for (let start = 0; start < ids.length; start += compendiumBatchSize) {
        const data = await client<{ compendiumEntriesByIds: CompendiumEntry[] }>(
          `query($ids: [String!]!, $campaignId: ID) {
            compendiumEntriesByIds(ids: $ids, campaignId: $campaignId) { id restricted }
          }`,
          { ids: ids.slice(start, start + compendiumBatchSize), campaignId },
        );
        entries.push(...data.compendiumEntriesByIds);
      }
      return entries;
    },
  };
}
