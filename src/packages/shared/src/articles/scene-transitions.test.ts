import { describe, expect, it } from 'vitest';

import type { ArticleListItem } from './article-list-item';
import {
  incomingScenes,
  linkedScenes,
  linksOfScenes,
  plotOfScene,
  plotScenes,
  replaceTransitions,
  type SceneLink,
} from './scene-transitions';

const item = (id: string, category: string, parentId: string | null = null, order: number | null = null) =>
  ({
    id,
    parentId,
    name: id,
    category,
    order,
    status: 'DRAFT',
    summary: null,
    isCampaignArticle: true,
    isPlayed: null,
  }) as ArticleListItem;

const articles = [
  item('act', 'PLOT'),
  item('road', 'SCENE', 'act', 1),
  item('camp', 'SCENE', 'act', 0),
  item('mill', 'SETTLEMENT', 'act', 2),
  item('cellar', 'SCENE', 'mill'),
  item('side', 'PLOT', 'act', 3),
  item('cliff', 'SCENE', 'side'),
  item('other', 'PLOT'),
  item('harbour', 'SCENE', 'other'),
  item('dream', 'SCENE'),
];

const links: SceneLink[] = [
  { sourceId: 'camp', targetId: 'road', condition: 'at dawn' },
  { sourceId: 'road', targetId: 'harbour', condition: null },
  { sourceId: 'dream', targetId: 'camp', condition: null },
  { sourceId: 'harbour', targetId: 'dream', condition: null },
];

const names = (list: readonly ArticleListItem[]) => list.map((article) => article.id);

describe('plotScenes', () => {
  it('lists scenes in tree order and keeps those of side plots apart', () => {
    const { scenes, sidePlots, allScenes } = plotScenes(articles, 'act');

    expect(names(scenes)).toEqual(['camp', 'road', 'cellar']);
    expect(names(sidePlots)).toEqual(['side']);
    expect(names(allScenes)).toEqual(['camp', 'road', 'cellar', 'cliff']);
  });

  it('is empty for an unknown plot', () => {
    expect(plotScenes(articles, 'gone').allScenes).toEqual([]);
  });
});

describe('links', () => {
  const ids = new Set(['camp', 'road', 'cellar', 'cliff']);

  it('finds scenes of other plots in both directions', () => {
    expect(names(linkedScenes(articles, links, ids))).toEqual(['harbour', 'dream']);
    expect(linksOfScenes(links, ids)).toHaveLength(3);
  });

  it('lists where a scene comes from', () => {
    expect(incomingScenes(articles, links, 'road').map(({ scene, condition }) => [scene.id, condition])).toEqual([
      ['camp', 'at dawn'],
    ]);
    expect(incomingScenes(articles, [{ sourceId: 'gone', targetId: 'road', condition: null }], 'road')).toEqual([]);
  });

  it('names the plot of a scene', () => {
    expect(plotOfScene(articles, 'cellar')?.id).toBe('act');
    expect(plotOfScene(articles, 'dream')).toBeNull();
  });

  it('replaces the transitions of one scene in place', () => {
    const next = replaceTransitions(links, 'road', [{ targetId: 'camp', condition: null }]);

    expect(next.map((link) => `${link.sourceId}>${link.targetId}`)).toEqual([
      'camp>road',
      'road>camp',
      'dream>camp',
      'harbour>dream',
    ]);
    expect(replaceTransitions(links, 'cliff', [{ targetId: 'road', condition: null }]).at(-1)?.sourceId).toBe('cliff');
  });
});
