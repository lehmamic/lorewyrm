import { ArticleCategory } from './article-category';
import type { ArticleListItem } from './article-list-item';
import { type ArticleTreeEntry, buildArticleTree } from './article-tree';

const storylineCategories: readonly string[] = [ArticleCategory.Plot, ArticleCategory.Scene];

function hasStoryline(entry: ArticleTreeEntry): boolean {
  return storylineCategories.includes(entry.category) || entry.children.some(hasStoryline);
}

function idsOf(entry: ArticleTreeEntry): string[] {
  return [entry.id, ...entry.children.flatMap(idsOf)];
}

export function storylineArticles(articles: readonly ArticleListItem[]): ArticleListItem[] {
  const ids = new Set(buildArticleTree(articles).filter(hasStoryline).flatMap(idsOf));

  return articles.filter((article) => ids.has(article.id));
}
