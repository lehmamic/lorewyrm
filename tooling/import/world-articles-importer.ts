import { worldArticleHref } from './article-links.ts';
import { syncArticles } from './article-sync.ts';
import { emptyReport, type Importer, mergeReports } from './importer.ts';
import { findOrCreateWorld } from './world-lookup.ts';

export const worldArticlesImporter: Importer = {
  name: 'World articles',
  async run(context) {
    const report = emptyReport();
    if (!context.wiki) {
      return report;
    }

    const name = context.worldName ?? context.wiki.title;
    if (!name) {
      throw new Error('The wiki has no index.md with a title. Name the world with --world.');
    }

    const world = await findOrCreateWorld(
      context,
      { name, description: context.wiki.description, color: 'INDIGO' },
      report,
    );
    const articles = await syncArticles({
      api: context.api,
      isDryRun: context.isDryRun,
      language: context.language,
      scope: { worldId: world.id },
      scopeExists: world.exists,
      keyPrefixes: ['world/'],
      articles: context.wiki.articles,
      hrefOf: (key, idByKey) => {
        const id = idByKey.get(key);
        return id ? worldArticleHref(world.id, id) : null;
      },
    });
    context.worlds.set(name, { ...world, articleIds: articles.idByKey });
    return mergeReports([
      report,
      { ...articles.report, warnings: [...context.wiki.warnings, ...articles.report.warnings] },
    ]);
  },
};
