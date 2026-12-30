import { ArticleCategory } from './article-category';
import type { ArticleListItem } from './article-list-item';
import { plotScenes } from './scene-transitions';

export type RunTarget = {
  scene: { id: string; name: string };
  // A session that already is in one of these scenes stays there
  sceneIds: ReadonlySet<string>;
};

export function runTargetOf(
  { id, name, category }: { id: string; name: string; category: string },
  articles: readonly ArticleListItem[],
): RunTarget | null {
  if (category === ArticleCategory.Scene) {
    return { scene: { id, name }, sceneIds: new Set([id]) };
  }
  if (category !== ArticleCategory.Plot) {
    return null;
  }

  const { allScenes } = plotScenes(articles, id);
  const scene = allScenes.find(({ isPlayed }) => !isPlayed) ?? allScenes[0];

  return scene
    ? { scene: { id: scene.id, name: scene.name }, sceneIds: new Set(allScenes.map((candidate) => candidate.id)) }
    : null;
}
