import { campaignArticleHref, worldArticleHref } from './article-links.ts';
import { articleBatchSize, syncArticles } from './article-sync.ts';
import type { ArticleEntry } from './import-api.ts';
import {
  emptyReport,
  type ImportContext,
  type ImportedWorld,
  type Importer,
  type ImportReport,
  mergeReports,
} from './importer.ts';
import { mapNpcs, type ReferenceCandidate } from './npc-mapping.ts';
import { npcFieldTargets, npcKeyPrefix } from './npc-source.ts';
import type { SourceArticle } from './source-article.ts';

const placeCategories: ReadonlySet<string> = new Set(Object.values(npcFieldTargets).flat());

export const campaignArticlesImporter: Importer = {
  name: 'Campaign articles',
  async run(context) {
    const reports: ImportReport[] = [];

    for (const source of context.prototype?.campaigns ?? []) {
      const campaign = context.campaigns.get(source.id);
      if (!campaign) {
        continue;
      }

      const world = context.worlds.get(campaign.worldName)!;
      const worldArticles = await loadWorldArticles(context, world);
      const worldArticleIds = new Map(worldArticles.flatMap(({ key, id }) => (key && id ? [[key, id]] : [])));
      const own = campaign.exists ? await context.api.articles({ campaignId: campaign.id }) : [];
      const npcs = await mapNpcs(source.articles, {
        api: context.api,
        ruleSystemId: source.ruleSystemId,
        campaignId: campaign.exists ? campaign.id : null,
        statblockIds: campaign.statblockIds ?? new Map(),
        scopes: [await campaignCandidates(context, source.articles, own), worldArticles],
      });
      const { report } = await syncArticles({
        api: context.api,
        isDryRun: context.isDryRun,
        language: context.language,
        scope: { campaignId: campaign.id },
        scopeExists: campaign.exists,
        keyPrefixes: ['doc:', npcKeyPrefix],
        articles: npcs.articles,
        hrefOf: (key, idByKey) => {
          const id = idByKey.get(key);
          const worldArticleId = worldArticleIds.get(key);
          return id
            ? campaignArticleHref(campaign.id, id)
            : worldArticleId
              ? worldArticleHref(world.id, worldArticleId)
              : null;
        },
      });
      reports.push({
        ...report,
        skipped: [...source.skipped.map((line) => `${source.draft.name}: ${line}`), ...report.skipped],
        warnings: [...source.warnings, ...npcs.warnings, ...report.warnings],
      });
    }
    return reports.length > 0 ? mergeReports(reports) : emptyReport();
  },
};

async function campaignCandidates(
  context: ImportContext,
  source: readonly SourceArticle[],
  existing: readonly ArticleEntry[],
): Promise<ReferenceCandidate[]> {
  const sourceKeys = new Set(source.map(({ key }) => key));
  const others = existing.filter(({ sourceKey }) => sourceKey === null || !sourceKeys.has(sourceKey));
  return [
    ...source.map(({ key, name, category }) => ({ key, id: null, name, category })),
    ...(await toCandidates(context, others)),
  ];
}

async function loadWorldArticles(context: ImportContext, world: ImportedWorld): Promise<readonly ReferenceCandidate[]> {
  const { api, wiki } = context;
  const existing = await toCandidates(context, world.exists ? await api.articles({ worldId: world.id }) : []);
  const keys = new Set(existing.map(({ key }) => key));
  const planned = world.articleIds
    ? (wiki?.articles ?? [])
        .filter(({ key }) => !keys.has(key))
        .map(({ key, name, category }) => ({ key, id: world.articleIds!.get(key) ?? null, name, category }))
    : [];
  return [...existing, ...planned];
}

// The list names an article in the language of the user, a place of the source is named in that of the import.
async function toCandidates(
  { api, language }: ImportContext,
  entries: readonly ArticleEntry[],
): Promise<ReferenceCandidate[]> {
  const places = entries.filter(({ category }) => placeCategories.has(category)).map(({ articleId }) => articleId);
  const names = new Map<string, string>();
  for (let start = 0; start < places.length; start += articleBatchSize) {
    for (const { id, texts } of await api.articleNames(places.slice(start, start + articleBatchSize))) {
      const text = texts.find((candidate) => candidate.language === language);
      if (text) {
        names.set(id, text.name);
      }
    }
  }
  return entries.map(({ sourceKey, articleId, name, category }) => ({
    key: sourceKey,
    id: articleId,
    name: names.get(articleId) ?? name,
    category,
  }));
}
