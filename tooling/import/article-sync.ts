import { type ArticleHref, rewriteLinks } from './article-links.ts';
import type {
  ArticleDetails,
  ArticleEntry,
  ArticleScope,
  ArticleUpdate,
  ImportApi,
  NpcDetails,
  NpcHoldings,
  NpcTexts,
} from './import-api.ts';
import { emptyReport, type ImportReport } from './importer.ts';
import type { Language } from './language.ts';
import { normalizeText, type SourceArticle } from './source-article.ts';

export type ArticleSync = {
  api: ImportApi;
  isDryRun: boolean;
  language: Language;
  scope: ArticleScope;
  scopeExists: boolean;
  keyPrefixes: readonly string[];
  articles: readonly SourceArticle[];
  hrefOf: (key: string, idByKey: ReadonlyMap<string, string>) => ReturnType<ArticleHref>;
};

// The texts are those of the language of the import. Without one, name stays the shown name and the rest is empty.
type LiveArticle = ArticleEntry &
  Pick<ArticleDetails, 'references' | 'transitions'> & {
    isWritten: boolean;
    aliases: string[];
    content: string | null;
    role: string | null;
    npc: NpcDetails | null;
  };

export const articleBatchSize = 25;
const plannedIdPrefix = 'planned:';

export async function syncArticles(
  sync: ArticleSync,
): Promise<{ report: ImportReport; idByKey: ReadonlyMap<string, string> }> {
  const { api, isDryRun, scope } = sync;
  const report = emptyReport();
  const source = parentsFirst(sync.articles);
  const entries = sync.scopeExists ? await api.articles(scope) : [];
  const idByKey = idsBySourceKey(entries);
  const sourceKeys = new Set(source.map((article) => article.key));
  const isImported = (key: string) => sync.keyPrefixes.some((prefix) => key.startsWith(prefix));
  report.missing = entries
    .filter((entry) => entry.sourceKey !== null && isImported(entry.sourceKey) && !sourceKeys.has(entry.sourceKey))
    .map((entry) => entry.name);

  const live = await loadLiveArticles(
    sync,
    entries,
    source.flatMap((article) => idByKey.get(article.key) ?? []),
  );
  const created = new Set<string>();
  const changed = new Set<string>();

  for (const article of source.filter((candidate) => !idByKey.has(candidate.key))) {
    const creation = {
      name: article.name,
      category: article.category,
      parentId: article.parentKey === null ? null : idByKey.get(article.parentKey)!,
      summary: article.summary ?? null,
      sourceKey: article.key,
      language: sync.language,
    };
    const id = isDryRun
      ? plannedIdPrefix + article.key
      : await withArticle(article, () => api.createArticle(scope, creation));
    idByKey.set(article.key, id);
    created.add(article.key);
    live.set(id, {
      ...creation,
      articleId: id,
      order: null,
      status: 'DRAFT',
      isWritten: true,
      aliases: [],
      content: null,
      role: null,
      references: [],
      npc: null,
      transitions: [],
    });
    report.created.push(article.name);
  }

  for (const article of source) {
    let current = live.get(idByKey.get(article.key)!)!;
    const rewrite = (text: string | null) => {
      const { markdown, warnings } = rewriteLinks(text ?? '', article.path, (key) => sync.hrefOf(key, idByKey));
      report.warnings.push(...warnings.map((warning) => `${article.key}: ${warning}`));
      return normalizeText(markdown);
    };

    const update = updateOf(
      sync.language,
      article,
      current,
      rewrite(article.content),
      idByKey,
      created.has(article.key),
    );
    const hidesNpc = article.npcDetails !== undefined && current.category !== article.category;
    if (hidesNpc && !isDryRun) {
      await withArticle(article, () => api.updateArticle(update));
      const [details] = await api.articleDetails([current.articleId]);
      if (!details) {
        throw new Error(`The article ${current.articleId} could not be read. Run the import again.`);
      }
      current = afterUpdate(current, update, npcIn(details, sync.language));
    }
    if (article.npcDetails) {
      update.npc = npcOf(article.npcDetails, current.npc, rewrite);
    }
    const needsUpdate = isChanged(current, update);
    if (!needsUpdate && !hidesNpc) {
      continue;
    }
    if (needsUpdate && !isDryRun) {
      await withArticle(article, () => api.updateArticle(update));
    }
    live.set(current.articleId, afterUpdate(current, update, update.npc ?? current.npc));
    changed.add(article.key);
  }

  for (const article of source) {
    if (await syncTransitions(sync, article, live.get(idByKey.get(article.key)!)!, idByKey)) {
      changed.add(article.key);
    }
  }

  const existing = source.filter((article) => !created.has(article.key));
  report.updated = existing.filter((article) => changed.has(article.key)).map((article) => article.name);
  report.unchanged = existing.length - report.updated.length;

  await reorder(sync, source, live, idByKey, report);
  return { report, idByKey };
}

function parentsFirst(articles: readonly SourceArticle[]): SourceArticle[] {
  const byKey = new Map(articles.map((article) => [article.key, article]));
  const sorted = new Set<SourceArticle>();

  const visit = (article: SourceArticle, children: readonly string[]) => {
    if (children.includes(article.key)) {
      throw new Error(`${article.key} belongs to one of its own children.`);
    }
    const parent = article.parentKey === null ? null : byKey.get(article.parentKey);
    if (parent === undefined) {
      throw new Error(`${article.key} belongs to ${article.parentKey}, which is not part of the import.`);
    }
    if (parent && !sorted.has(parent)) {
      visit(parent, [...children, article.key]);
    }
    sorted.add(article);
  };

  articles.forEach((article) => visit(article, []));
  return [...sorted];
}

function idsBySourceKey(entries: readonly ArticleEntry[]): Map<string, string> {
  const idByKey = new Map<string, string>();
  for (const { articleId, name, sourceKey } of entries) {
    if (sourceKey === null) {
      continue;
    }
    if (idByKey.has(sourceKey)) {
      throw new Error(`Two articles have the source key ${sourceKey} ("${name}"). Delete one of them in DM Tool.`);
    }
    idByKey.set(sourceKey, articleId);
  }
  return idByKey;
}

function npcIn({ texts, npc }: ArticleDetails, language: Language): NpcDetails | null {
  const text = texts.find((candidate) => candidate.language === language);
  return npc && { ...mapTexts(text?.npc ?? null, (value) => value), ...npc };
}

async function loadLiveArticles(
  { api, language }: ArticleSync,
  entries: readonly ArticleEntry[],
  ids: readonly string[],
): Promise<Map<string, LiveArticle>> {
  const details = new Map<string, ArticleDetails>();
  for (let start = 0; start < ids.length; start += articleBatchSize) {
    for (const article of await api.articleDetails(ids.slice(start, start + articleBatchSize))) {
      details.set(article.id, article);
    }
  }
  const unread = ids.find((id) => !details.has(id));
  if (unread) {
    throw new Error(`The article ${unread} could not be read. Run the import again.`);
  }

  const liveIds = new Set(entries.map((entry) => entry.articleId));
  return new Map(
    entries.map((entry) => {
      const read = details.get(entry.articleId);
      const text = read?.texts.find((candidate) => candidate.language === language);
      return [
        entry.articleId,
        {
          ...entry,
          parentId: entry.parentId !== null && liveIds.has(entry.parentId) ? entry.parentId : null,
          isWritten: text !== undefined,
          name: text?.name ?? entry.name,
          summary: text?.summary ?? null,
          aliases: text?.aliases ?? [],
          content: text?.content ?? null,
          role: text?.role ?? null,
          references: read?.references ?? [],
          npc: read ? npcIn(read, language) : null,
          transitions: read?.transitions ?? [],
        },
      ];
    }),
  );
}

function updateOf(
  language: Language,
  article: SourceArticle,
  current: LiveArticle,
  content: string | null,
  idByKey: ReadonlyMap<string, string>,
  isNew: boolean,
): ArticleUpdate {
  const mapped = article.references.flatMap(({ field, targetKey, targetId }) => {
    const id = targetId ?? (targetKey === null ? undefined : idByKey.get(targetKey)!);
    return id === undefined ? [] : [{ field, targetId: id }];
  });
  const kept = current.references
    .filter(
      ({ field }) =>
        article.category === current.category && !article.references.some((reference) => reference.field === field),
    )
    .map(({ field, target }) => ({ field, targetId: target.articleId }));

  return {
    id: current.articleId,
    language,
    name: article.name.trim(),
    ...(article.aliases && { aliases: article.aliases }),
    ...(article.role !== undefined && { role: article.role }),
    category: article.category,
    ...(isNew && article.status && { status: article.status }),
    summary: article.summary === undefined ? current.summary : article.summary,
    content,
    parentId: article.parentKey === null ? null : idByKey.get(article.parentKey)!,
    references: [...mapped, ...kept],
  };
}

function afterUpdate(current: LiveArticle, update: ArticleUpdate, npc: NpcDetails | null): LiveArticle {
  return {
    ...current,
    ...update,
    isWritten: true,
    role: update.role ?? current.role,
    npc,
    order: update.parentId === current.parentId ? current.order : null,
    references: update.references.map(({ field, targetId }) => ({ field, target: { articleId: targetId } })),
  };
}

function npcOf(
  source: NpcDetails,
  current: NpcHoldings | null,
  rewrite: (text: string | null) => string | null,
): NpcDetails {
  return {
    ...mapTexts(source, rewrite),
    statblock: source.statblock ?? current?.statblock ?? null,
    loot: source.loot.length > 0 ? source.loot : (current?.loot ?? []),
  };
}

function mapTexts(npc: NpcDetails | null, change: (text: string | null) => string | null): NpcTexts {
  return {
    appearance: change(npc?.appearance ?? null),
    background: change(npc?.background ?? null),
    motivation: change(npc?.motivation ?? null),
    relationships: change(npc?.relationships ?? null),
    rumours: change(npc?.rumours ?? null),
    secret: change(npc?.secret ?? null),
  };
}

function comparableNpc(npc: NpcDetails | null): string {
  return JSON.stringify([
    mapTexts(npc, normalizeText),
    npc?.statblock?.entryId ?? null,
    npc?.statblock?.statblockId ?? null,
    npc?.statblock?.characterId ?? null,
    (npc?.loot ?? []).map(({ entryId, text }) => [entryId ?? null, text ?? null]),
  ]);
}

function isChanged(current: LiveArticle, update: ArticleUpdate): boolean {
  return (
    !current.isWritten ||
    current.name !== update.name ||
    current.category !== update.category ||
    (update.status !== undefined && current.status !== update.status) ||
    current.parentId !== update.parentId ||
    normalizeText(current.summary) !== update.summary ||
    normalizeText(current.content) !== update.content ||
    (update.aliases !== undefined && JSON.stringify(current.aliases) !== JSON.stringify(update.aliases)) ||
    (update.role !== undefined && normalizeText(current.role) !== normalizeText(update.role)) ||
    (update.npc !== undefined && comparableNpc(current.npc) !== comparableNpc(update.npc)) ||
    current.references.length !== update.references.length ||
    update.references.some(
      ({ field, targetId }) =>
        !current.references.some((reference) => reference.field === field && reference.target.articleId === targetId),
    )
  );
}

async function syncTransitions(
  { api, isDryRun }: ArticleSync,
  article: SourceArticle,
  current: LiveArticle,
  idByKey: ReadonlyMap<string, string>,
): Promise<boolean> {
  if (!article.transitions) {
    return false;
  }
  const wanted = article.transitions.map(({ targetKey, condition }) => ({
    targetId: idByKey.get(targetKey)!,
    condition,
  }));
  const isSame =
    wanted.length === current.transitions.length &&
    wanted.every(({ targetId, condition }, index) => {
      const transition = current.transitions[index]!;
      return transition.target.articleId === targetId && normalizeText(transition.condition) === condition;
    });
  if (isSame) {
    return false;
  }
  if (!isDryRun) {
    await withArticle(article, () => api.setSceneTransitions(current.articleId, wanted));
  }
  return true;
}

async function reorder(
  { api, isDryRun, scope }: ArticleSync,
  source: readonly SourceArticle[],
  live: ReadonlyMap<string, LiveArticle>,
  idByKey: ReadonlyMap<string, string>,
  report: ImportReport,
): Promise<void> {
  const orderedSource = source.filter((article) => article.order !== null);

  for (const parentKey of new Set(orderedSource.map((article) => article.parentKey))) {
    const wanted = orderedSource
      .filter((article) => article.parentKey === parentKey)
      .sort((left, right) => left.order! - right.order!)
      .map((article) => live.get(idByKey.get(article.key)!)!);
    const isOrdered = wanted.every(
      ({ order }, index) => order !== null && (index === 0 || wanted[index - 1]!.order! < order),
    );
    if (isOrdered) {
      continue;
    }

    const parentId = parentKey === null ? null : idByKey.get(parentKey)!;
    const others = [...live.values()]
      .filter((article) => article.parentId === parentId && !wanted.includes(article))
      .sort(
        (left, right) =>
          (left.order ?? Number.MAX_SAFE_INTEGER) - (right.order ?? Number.MAX_SAFE_INTEGER) ||
          left.name.localeCompare(right.name),
      );
    if (!isDryRun) {
      await api.reorderArticles(
        scope,
        parentId,
        [...wanted, ...others].map((article) => article.articleId),
      );
    }
    report.reordered += 1;
  }
}

async function withArticle<T>(article: SourceArticle, action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    throw new Error(`${article.key}: ${(error as Error).message}`, { cause: error });
  }
}
