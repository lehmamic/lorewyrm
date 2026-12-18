import { campaignArticleHref, worldArticleHref } from './article-links.ts';
import { syncArticles } from './article-sync.ts';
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
import { npcKeyPrefix } from './npc-source.ts';
import type { SourceArticle } from './source-article.ts';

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
        scopes: [campaignCandidates(source.articles, own), worldArticles],
      });
      const { report } = await syncArticles({
        api: context.api,
        isDryRun: context.isDryRun,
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

function campaignCandidates(source: readonly SourceArticle[], existing: readonly ArticleEntry[]): ReferenceCandidate[] {
  const sourceKeys = new Set(source.map(({ key }) => key));
  return [
    ...source.map(({ key, name, category }) => ({ key, id: null, name, category })),
    ...existing.filter(({ sourceKey }) => sourceKey === null || !sourceKeys.has(sourceKey)).map(toCandidate),
  ];
}

async function loadWorldArticles(
  { api, wiki }: ImportContext,
  world: ImportedWorld,
): Promise<readonly ReferenceCandidate[]> {
  const existing = (world.exists ? await api.articles({ worldId: world.id }) : []).map(toCandidate);
  const keys = new Set(existing.map(({ key }) => key));
  const planned = world.articleIds
    ? (wiki?.articles ?? [])
        .filter(({ key }) => !keys.has(key))
        .map(({ key, name, category }) => ({ key, id: world.articleIds!.get(key) ?? null, name, category }))
    : [];
  return [...existing, ...planned];
}

function toCandidate({ sourceKey, articleId, name, category }: ArticleEntry): ReferenceCandidate {
  return { key: sourceKey, id: articleId, name, category };
}
