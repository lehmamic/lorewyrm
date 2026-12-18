import { campaignArticleHref, worldArticleHref } from './article-links.ts';
import { syncArticles } from './article-sync.ts';
import {
  emptyReport,
  type ImportContext,
  type ImportedWorld,
  type Importer,
  type ImportReport,
  mergeReports,
} from './importer.ts';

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
      const worldArticleIds = await loadWorldArticleIds(context, world);
      const { report } = await syncArticles({
        api: context.api,
        isDryRun: context.isDryRun,
        scope: { campaignId: campaign.id },
        scopeExists: campaign.exists,
        keyPrefix: 'doc:',
        articles: source.articles,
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
        warnings: [...source.warnings, ...report.warnings],
      });
    }
    return reports.length > 0 ? mergeReports(reports) : emptyReport();
  },
};

async function loadWorldArticleIds({ api }: ImportContext, world: ImportedWorld): Promise<ReadonlyMap<string, string>> {
  if (world.articleIds) {
    return world.articleIds;
  }
  const articles = world.exists ? await api.articles({ worldId: world.id }) : [];
  return new Map(articles.flatMap(({ articleId, sourceKey }) => (sourceKey === null ? [] : [[sourceKey, articleId]])));
}
