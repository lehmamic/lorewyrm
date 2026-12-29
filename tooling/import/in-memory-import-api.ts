import type {
  ArticleDetails,
  ArticleEntry,
  ArticleScope,
  ArticleText,
  CampaignDraft,
  CampaignEntry,
  CompendiumEntry,
  ImportApi,
  NpcDetails,
  NpcHoldings,
  NpcTexts,
  RuleSystemEntry,
  StatblockEntry,
  WorldDraft,
  WorldEntry,
} from './import-api.ts';
import { languageOfLocale } from './language.ts';

type Shared = Omit<ArticleEntry, 'name' | 'summary'> &
  Pick<ArticleDetails, 'references' | 'transitions'> & {
    scopeId: string;
    texts: ArticleText[];
    holdings: NpcHoldings | null;
  };

// The other fields are the text the server would show the user, writing them changes that text.
export type StoredArticle = Shared & {
  name: string;
  summary: string | null;
  aliases: string[];
  content: string | null;
  role: string | null;
  npc: NpcDetails | null;
};

export class InMemoryImportApi implements ImportApi {
  userLocale: string | null = null;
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

  add({
    name,
    summary = null,
    aliases = [],
    content = null,
    role = null,
    npc = null,
    language = languageOfLocale(this.userLocale),
    ...article
  }: Partial<StoredArticle> & { name: string; scopeId: string; language?: string }): StoredArticle {
    const stored = this.withShownText({
      articleId: this.newId('article'),
      parentId: null,
      category: 'GENERAL',
      order: null,
      status: 'DRAFT',
      sourceKey: null,
      references: [],
      transitions: [],
      holdings: npc && { statblock: npc.statblock, loot: npc.loot },
      texts: [{ language, name, summary, aliases, content, role, npc: npc && textsOf(npc) }],
      ...article,
    });
    this.stored.push(stored);
    return stored;
  }

  locale: ImportApi['locale'] = () => Promise.resolve(this.userLocale);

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
        .map(({ articleId, category, texts, references, transitions, holdings }) => ({
          id: articleId,
          texts: texts.map((text) => ({ ...text, npc: category === 'PERSON' ? (text.npc ?? textsOf(null)) : null })),
          references,
          transitions,
          npc: category === 'PERSON' ? (holdings ?? { statblock: null, loot: [] }) : null,
        })),
    );
  };

  articleNames: ImportApi['articleNames'] = (ids) =>
    Promise.resolve(
      this.stored
        .filter((article) => ids.includes(article.articleId))
        .map(({ articleId, texts }) => ({
          id: articleId,
          texts: texts.map(({ language, name }) => ({ language, name })),
        })),
    );

  createArticle: ImportApi['createArticle'] = (scope, article) => {
    if (article.parentId !== null && !this.stored.some((stored) => stored.articleId === article.parentId)) {
      return Promise.reject(new Error('The parent was not found.'));
    }
    this.writes.push(`create ${article.sourceKey}`);
    return Promise.resolve(this.add({ ...article, scopeId: scopeId(scope) }).articleId);
  };

  updateArticle: ImportApi['updateArticle'] = (update) => {
    const { id, language, name, summary, content, aliases, role, npc, references, ...shared } = update;
    const stored = this.stored.find((candidate) => candidate.articleId === id)!;
    this.writes.push(`update ${stored.sourceKey}`);
    const former = stored.texts.find((text) => text.language === language);
    const text: ArticleText = {
      language,
      name,
      summary,
      content,
      aliases: aliases ?? former?.aliases ?? [],
      role: role ?? former?.role ?? null,
      npc: npc ? textsOf(npc) : (former?.npc ?? null),
    };
    const texts = former ? stored.texts.map((other) => (other === former ? text : other)) : [...stored.texts, text];
    Object.assign(stored, shared, {
      texts: shared.category === 'PERSON' ? texts : texts.map((written) => ({ ...written, role: null })),
      holdings: npc ? { statblock: npc.statblock, loot: npc.loot } : stored.holdings,
      order: shared.parentId === stored.parentId ? stored.order : null,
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

  private withShownText(shared: Shared): StoredArticle {
    const shown = () => {
      const reader = languageOfLocale(this.userLocale);
      const { texts } = article;
      return (
        texts.find((text) => text.language === reader) ??
        texts.find((text) => text.language === 'en') ??
        [...texts].sort((left, right) => left.language.localeCompare(right.language))[0]!
      );
    };
    const field = <Key extends 'name' | 'summary' | 'aliases' | 'content' | 'role'>(key: Key) => ({
      enumerable: true,
      get: () => shown()[key],
      set: (value: ArticleText[Key]) => {
        shown()[key] = value;
      },
    });
    const article = Object.defineProperties(shared, {
      name: field('name'),
      summary: field('summary'),
      aliases: field('aliases'),
      content: field('content'),
      role: field('role'),
      npc: {
        enumerable: true,
        get: () => article.holdings && { ...textsOf(shown().npc), ...article.holdings },
        set: (npc: NpcDetails | null) => {
          article.holdings = npc && { statblock: npc.statblock, loot: npc.loot };
          shown().npc = npc && textsOf(npc);
        },
      },
    }) as StoredArticle;
    return article;
  }

  private newId(kind: string): string {
    return `${kind}-${this.nextId++}`;
  }
}

function textsOf(npc: NpcTexts | null): NpcTexts {
  return {
    appearance: npc?.appearance ?? null,
    background: npc?.background ?? null,
    motivation: npc?.motivation ?? null,
    relationships: npc?.relationships ?? null,
    rumours: npc?.rumours ?? null,
    secret: npc?.secret ?? null,
  };
}

function scopeId(scope: ArticleScope): string {
  return 'worldId' in scope ? scope.worldId : scope.campaignId;
}
