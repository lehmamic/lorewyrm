import { isCampaignNpc } from './article-category';
import type { ArticleListItem } from './article-list-item';
import { type ArticleTreeEntry, buildArticleTree } from './article-tree';

export function articlesWithoutNpcs(articles: readonly ArticleListItem[]): ArticleListItem[] {
  const ids = new Set<string>();
  const visit = (entry: ArticleTreeEntry): boolean => {
    const holdsArticles = entry.children.map(visit).some(Boolean);
    const isShown = holdsArticles || !isCampaignNpc(entry);

    if (isShown) {
      ids.add(entry.id);
    }
    return isShown;
  };
  buildArticleTree(articles).forEach(visit);

  return articles.filter(({ id }) => ids.has(id));
}
