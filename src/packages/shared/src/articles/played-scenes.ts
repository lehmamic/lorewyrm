import type { ArticleListItem } from './article-list-item';
import { type ArticleTreeEntry, buildArticleTree } from './article-tree';
import { plotScenes } from './scene-transitions';

export type PlayedCount = { played: number; total: number };

export function playedScenesOf(articles: readonly ArticleListItem[], plotId: string): PlayedCount {
  const { allScenes } = plotScenes(articles, plotId);

  return { played: allScenes.filter(({ isPlayed }) => isPlayed === true).length, total: allScenes.length };
}

const hasUnplayedBelow = ({ children }: ArticleTreeEntry): boolean =>
  children.some((child) => child.isPlayed === false || hasUnplayedBelow(child));

const idsOf = (entry: ArticleTreeEntry): string[] => [entry.id, ...entry.children.flatMap(idsOf)];

// Drops whole subtrees only, so that nothing loses its parent.
export function withoutPlayed(articles: readonly ArticleListItem[]): ArticleListItem[] {
  const hidden = new Set<string>();
  const visit = (entry: ArticleTreeEntry) => {
    if (entry.isPlayed === true && !hasUnplayedBelow(entry)) {
      idsOf(entry).forEach((id) => hidden.add(id));
    } else {
      entry.children.forEach(visit);
    }
  };
  buildArticleTree(articles).forEach(visit);

  return articles.filter(({ id }) => !hidden.has(id));
}
