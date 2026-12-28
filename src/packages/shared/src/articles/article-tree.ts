import { categoryRank } from './article-category';
import type { ArticleListItem } from './article-list-item';

export type ArticleTreeEntry = ArticleListItem & { children: ArticleTreeEntry[] };

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

export function compareSiblings(left: ArticleListItem, right: ArticleListItem): number {
  if (left.order !== null && right.order !== null && left.order !== right.order) {
    return left.order - right.order;
  }

  if (left.order !== null && right.order === null) {
    return -1;
  }

  if (left.order === null && right.order !== null) {
    return 1;
  }

  return categoryRank(left.category) - categoryRank(right.category) || collator.compare(left.name, right.name);
}

export function effectiveParentId(article: ArticleListItem, ids: ReadonlySet<string>): string | null {
  return article.parentId !== null && ids.has(article.parentId) && article.parentId !== article.id
    ? article.parentId
    : null;
}

export function buildArticleTree(articles: readonly ArticleListItem[]): ArticleTreeEntry[] {
  const ids = new Set(articles.map((article) => article.id));
  const byParent = new Map<string | null, ArticleListItem[]>();

  for (const article of articles) {
    const parentId = effectiveParentId(article, ids);
    byParent.set(parentId, [...(byParent.get(parentId) ?? []), article]);
  }

  const visited = new Set<string>();
  const build = (parentId: string | null): ArticleTreeEntry[] =>
    [...(byParent.get(parentId) ?? [])]
      .filter((article) => !visited.has(article.id))
      .sort(compareSiblings)
      .map((article) => {
        visited.add(article.id);
        return { ...article, children: build(article.id) };
      });

  return build(null);
}

export function siblingsOf(articles: readonly ArticleListItem[], id: string): ArticleListItem[] {
  const ids = new Set(articles.map((article) => article.id));
  const article = articles.find((candidate) => candidate.id === id);

  if (!article) {
    return [];
  }

  const parentId = effectiveParentId(article, ids);

  return articles.filter((candidate) => effectiveParentId(candidate, ids) === parentId).sort(compareSiblings);
}

export function moveAmongSiblings(
  articles: readonly ArticleListItem[],
  id: string,
  toIndex: number,
  visibleIds: ReadonlySet<string> = new Set(articles.map((article) => article.id)),
): { parentId: string | null; orderedIds: string[] } | null {
  const siblings = siblingsOf(articles, id);
  const visible = siblings.filter((article) => visibleIds.has(article.id));
  const from = visible.findIndex((article) => article.id === id);

  if (from < 0 || toIndex < 0 || toIndex >= visible.length || from === toIndex) {
    return null;
  }

  const ids = new Set(articles.map((article) => article.id));
  const reordered = visible.filter((article) => article.id !== id);
  reordered.splice(toIndex, 0, visible[from]!);

  return {
    parentId: effectiveParentId(visible[from]!, ids),
    orderedIds: siblings.map((article) =>
      visibleIds.has(article.id) ? reordered[visible.indexOf(article)]!.id : article.id,
    ),
  };
}

export function applyOrder(articles: readonly ArticleListItem[], orderedIds: readonly string[]): ArticleListItem[] {
  const positions = new Map(orderedIds.map((id, index) => [id, index]));

  return articles.map((article) =>
    positions.has(article.id) ? { ...article, order: positions.get(article.id)! } : article,
  );
}

export function ancestorIds(articles: readonly ArticleListItem[], id: string): string[] {
  const ids = new Set(articles.map((article) => article.id));
  const byId = new Map(articles.map((article) => [article.id, article]));
  const ancestors: string[] = [];
  let current = byId.get(id);

  while (current) {
    const parentId = effectiveParentId(current, ids);

    if (parentId === null || ancestors.includes(parentId)) {
      break;
    }

    ancestors.push(parentId);
    current = byId.get(parentId);
  }

  return ancestors;
}

export function descendantIds(articles: readonly ArticleListItem[], id: string): Set<string> {
  const ids = new Set(articles.map((article) => article.id));
  const result = new Set<string>();
  let frontier = [id];

  while (frontier.length > 0) {
    const next = articles
      .filter((article) => {
        const parentId = effectiveParentId(article, ids);
        return parentId !== null && frontier.includes(parentId) && !result.has(article.id);
      })
      .map((article) => article.id);
    next.forEach((child) => result.add(child));
    frontier = next;
  }

  return result;
}

export function filterTree(
  articles: readonly ArticleListItem[],
  matches: (article: ArticleListItem) => boolean,
): { articles: ArticleListItem[]; mutedIds: Set<string> } {
  const ids = new Set(articles.map((article) => article.id));
  const parents = new Map(articles.map((article) => [article.id, effectiveParentId(article, ids)]));
  const matched = new Set(articles.filter(matches).map((article) => article.id));
  const mutedIds = new Set<string>();

  for (const id of matched) {
    let parentId = parents.get(id);

    while (parentId && !matched.has(parentId) && !mutedIds.has(parentId)) {
      mutedIds.add(parentId);
      parentId = parents.get(parentId);
    }
  }

  return { articles: articles.filter((article) => matched.has(article.id) || mutedIds.has(article.id)), mutedIds };
}
