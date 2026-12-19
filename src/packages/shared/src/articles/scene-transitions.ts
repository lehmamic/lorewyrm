import { ArticleCategory } from './article-category';
import type { ArticleListItem } from './article-list-item';
import { ancestorIds, type ArticleTreeEntry, buildArticleTree } from './article-tree';

export type SceneLink = { sourceId: string; targetId: string; condition: string | null };

export type SceneTransition = Omit<SceneLink, 'sourceId'>;

export type PlotScenes = { scenes: ArticleListItem[]; sidePlots: ArticleListItem[]; allScenes: ArticleListItem[] };

export const conditionMaxLength = 300;

export function plotScenes(articles: readonly ArticleListItem[], plotId: string): PlotScenes {
  const result: PlotScenes = { scenes: [], sidePlots: [], allScenes: [] };

  const visit = (entries: readonly ArticleTreeEntry[], isSidePlot: boolean) => {
    for (const entry of entries) {
      const isPlot = entry.category === ArticleCategory.Plot;

      if (entry.category === ArticleCategory.Scene) {
        result.allScenes.push(entry);
        if (!isSidePlot) {
          result.scenes.push(entry);
        }
      }
      if (isPlot && !isSidePlot) {
        result.sidePlots.push(entry);
      }
      visit(entry.children, isSidePlot || isPlot);
    }
  };
  visit(findEntry(buildArticleTree(articles), plotId)?.children ?? [], false);

  return result;
}

function findEntry(entries: readonly ArticleTreeEntry[], id: string): ArticleTreeEntry | null {
  for (const entry of entries) {
    const found = entry.id === id ? entry : findEntry(entry.children, id);
    if (found) {
      return found;
    }
  }
  return null;
}

export function linksOfScenes(links: readonly SceneLink[], sceneIds: ReadonlySet<string>): SceneLink[] {
  return links.filter((link) => sceneIds.has(link.sourceId) || sceneIds.has(link.targetId));
}

export function linkedScenes(
  articles: readonly ArticleListItem[],
  links: readonly SceneLink[],
  sceneIds: ReadonlySet<string>,
): ArticleListItem[] {
  const linked = new Set(linksOfScenes(links, sceneIds).flatMap((link) => [link.sourceId, link.targetId]));

  return articles.filter((article) => linked.has(article.id) && !sceneIds.has(article.id));
}

export function incomingScenes<T extends { readonly id: string }>(
  articles: readonly T[],
  links: readonly SceneLink[],
  sceneId: string,
): { scene: T; condition: string | null }[] {
  const byId = new Map(articles.map((article) => [article.id, article]));

  return links.flatMap((link) => {
    const scene = link.targetId === sceneId ? byId.get(link.sourceId) : undefined;
    return scene ? [{ scene, condition: link.condition }] : [];
  });
}

export function plotOfScene(articles: readonly ArticleListItem[], sceneId: string): ArticleListItem | null {
  const byId = new Map(articles.map((article) => [article.id, article]));

  return (
    ancestorIds(articles, sceneId)
      .map((id) => byId.get(id)!)
      .find((article) => article.category === ArticleCategory.Plot) ?? null
  );
}

export function transitionsOf(links: readonly SceneLink[], sourceId: string): SceneTransition[] {
  return links.filter((link) => link.sourceId === sourceId).map(({ targetId, condition }) => ({ targetId, condition }));
}

export function replaceTransitions(
  links: readonly SceneLink[],
  sourceId: string,
  transitions: readonly SceneTransition[],
): SceneLink[] {
  const first = links.findIndex((link) => link.sourceId === sourceId);
  const position = first < 0 ? links.length : first;
  const rest = links.slice(position).filter((link) => link.sourceId !== sourceId);

  return [...links.slice(0, position), ...transitions.map((transition) => ({ sourceId, ...transition })), ...rest];
}
