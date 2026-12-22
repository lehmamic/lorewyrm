import type {
  ArticleDetails,
  ArticleEntry,
  ArticleScope,
  CampaignDraft,
  CampaignEntry,
  CompendiumEntry,
  ImportApi,
  RuleSystemEntry,
  StatblockEntry,
  WorldDraft,
  WorldEntry,
} from '../../../../../tooling/import/import-api.ts';

export type StoredArticle = ArticleEntry &
  Pick<ArticleDetails, 'aliases' | 'content' | 'role' | 'references' | 'transitions' | 'npc'> & {
    scopeId: string;
    isReleased: boolean;
  };

export class InMemoryImportApi implements ImportApi {
  readonly worldEntries: (WorldEntry & { draft?: WorldDraft })[] = [];
  readonly campaignEntries: (CampaignEntry & { draft?: CampaignDraft })[] = [];
  readonly stored: StoredArticle[] = [];
  readonly storedStatblocks: (StatblockEntry & { campaignId: string })[] = [];
  readonly writes: string[] = [];
  readonly detailBatches: number[] = [];
  compendium: CompendiumEntry[] = [];
  systems: RuleSystemEntry[] = [
    { id: 'dnd-2024', name: 'D&D 2024', status: 'ACTIVE' },
    { id: 'mausritter', name: 'Mausritter', status: 'PLANNED' },
  ];

  private nextId = 1;

  article(sourceKey: string): StoredArticle {
    return this.stored.find((article) => article.sourceKey === sourceKey)!;
  }

  add(article: Partial<StoredArticle> & { name: string; scopeId: string }): StoredArticle {
    const stored: StoredArticle = {
      articleId: this.newId('article'),
      parentId: null,
      category: 'GENERAL',
      order: null,
      status: 'DRAFT',
      summary: null,
      sourceKey: null,
      aliases: [],
      content: null,
      role: null,
      references: [],
      npc: null,
      isReleased: false,
      transitions: [],
      ...article,
    };
    this.stored.push(stored);
    return stored;
  }

  worlds: ImportApi['worlds'] = () => Promise.resolve(this.worldEntries);

  createWorld: ImportApi['createWorld'] = (draft) => {
    const id = this.newId('world');
    this.writes.push(`world ${draft.name}`);
    this.worldEntries.push({ id, name: draft.name, kind: 'OWN', viewerRole: 'OWNER', draft });
    return Promise.resolve(id);
  };

  ruleSystems: ImportApi['ruleSystems'] = () => Promise.resolve(this.systems);

  campaigns: ImportApi['campaigns'] = () => Promise.resolve(this.campaignEntries);

  createCampaign: ImportApi['createCampaign'] = (worldId, draft) => {
    const id = this.newId('campaign');
    this.writes.push(`campaign ${draft.name}`);
    this.campaignEntries.push({ id, name: draft.name, viewerRole: 'GAME_MASTER', world: { worldId }, draft });
    return Promise.resolve(id);
  };

  articles: ImportApi['articles'] = (scope) =>
    Promise.resolve(
      this.stored
        .filter((article) => article.scopeId === scopeId(scope))
        .map(({ articleId, parentId, name, category, order, status, summary, sourceKey }) => ({
          articleId,
          parentId,
          name,
          category,
          order,
          status,
          summary,
          sourceKey,
        })),
    );

  articleDetails: ImportApi['articleDetails'] = (ids) => {
    this.detailBatches.push(ids.length);
    return Promise.resolve(
      this.stored
        .filter((article) => ids.includes(article.articleId))
        .map(({ articleId, aliases, category, content, role, references, transitions, npc }) => ({
          id: articleId,
          aliases,
          content,
          role,
          references,
          transitions,
          npc: category === 'PERSON' ? npc : null,
        })),
    );
  };

  createArticle: ImportApi['createArticle'] = (scope, article) => {
    if (article.parentId !== null && !this.stored.some((stored) => stored.articleId === article.parentId)) {
      return Promise.reject(new Error('The parent was not found.'));
    }
    this.writes.push(`create ${article.sourceKey}`);
    return Promise.resolve(this.add({ ...article, scopeId: scopeId(scope) }).articleId);
  };

  updateArticle: ImportApi['updateArticle'] = ({ id, references, npc, ...article }) => {
    const stored = this.stored.find((candidate) => candidate.articleId === id)!;
    this.writes.push(`update ${stored.sourceKey}`);
    Object.assign(stored, article, {
      npc: npc ?? stored.npc,
      order: article.parentId === stored.parentId ? stored.order : null,
      references: references.map(({ field, targetId }) => ({ field, target: { articleId: targetId } })),
    });
    return Promise.resolve();
  };

  setSceneTransitions: ImportApi['setSceneTransitions'] = (id, transitions) => {
    const scene = this.stored.find((candidate) => candidate.articleId === id)!;
    const isScene = (articleId: string) =>
      this.stored.some((article) => article.articleId === articleId && article.category === 'SCENE');
    if (!isScene(id) || transitions.some(({ targetId }) => !isScene(targetId))) {
      return Promise.reject(new Error('The next scene is not available here.'));
    }
    this.writes.push(`transitions ${scene.sourceKey}`);
    scene.transitions = transitions.map(({ targetId, condition }) => ({ condition, target: { articleId: targetId } }));
    return Promise.resolve();
  };

  reorderArticles: ImportApi['reorderArticles'] = (scope, parentId, orderedIds) => {
    const siblings = this.stored.filter(
      (article) => article.scopeId === scopeId(scope) && article.parentId === parentId,
    );
    if (siblings.length !== orderedIds.length || siblings.some((article) => !orderedIds.includes(article.articleId))) {
      return Promise.reject(new Error('The order must list exactly the siblings.'));
    }
    this.writes.push('reorder');
    siblings.forEach((article) => (article.order = orderedIds.indexOf(article.articleId)));
    return Promise.resolve();
  };

  statblock(sourceKey: string): StatblockEntry {
    return this.storedStatblocks.find((statblock) => statblock.sourceKey === sourceKey)!;
  }

  statblocks: ImportApi['statblocks'] = (campaignId) =>
    Promise.resolve(this.storedStatblocks.filter((statblock) => statblock.campaignId === campaignId));

  createStatblock: ImportApi['createStatblock'] = (campaignId, statblock) => {
    this.writes.push(`create ${statblock.sourceKey}`);
    const id = this.newId('statblock');
    this.storedStatblocks.push({ id, campaignId, baseEntryId: null, baseStatblockId: null, ...statblock });
    return Promise.resolve(id);
  };

  updateStatblock: ImportApi['updateStatblock'] = ({ id, ...statblock }) => {
    const stored = this.storedStatblocks.find((candidate) => candidate.id === id)!;
    this.writes.push(`update ${stored.sourceKey}`);
    Object.assign(stored, statblock);
    return Promise.resolve();
  };

  compendiumEntries: ImportApi['compendiumEntries'] = (_campaignId, ids) =>
    Promise.resolve(this.compendium.filter(({ id }) => ids.includes(id)));

  private newId(kind: string): string {
    return `${kind}-${this.nextId++}`;
  }
}

function scopeId(scope: ArticleScope): string {
  return 'worldId' in scope ? scope.worldId : scope.campaignId;
}
