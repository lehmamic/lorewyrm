import { describe, expect, it } from 'vitest';

import type { ArticleListItem } from './article-list-item';
import { moveAmongSiblings } from './article-tree';
import { storylineArticles } from './storyline-tree';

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
  item('act-one', 'PLOT', null, 0),
  item('notes', 'GENERAL', null, 1),
  item('act-two', 'PLOT', null, 2),
  item('log', 'SESSION_REPORT', null, 3),
  item('part', 'GENERAL', null, 4),
  item('dream', 'SCENE', 'part'),
  item('cellar', 'SETTLEMENT', 'act-one'),
];

describe('storylineArticles', () => {
  it('keeps top-level articles with a plot or a scene and everything below them', () => {
    expect(storylineArticles(articles).map((article) => article.id)).toEqual([
      'act-one',
      'act-two',
      'part',
      'dream',
      'cellar',
    ]);
  });
});

describe('moveAmongSiblings with hidden siblings', () => {
  const visible = new Set(storylineArticles(articles).map((article) => article.id));

  it('sends all siblings and leaves the hidden ones in their place', () => {
    expect(moveAmongSiblings(articles, 'act-one', 2, visible)).toEqual({
      parentId: null,
      orderedIds: ['act-two', 'notes', 'part', 'log', 'act-one'],
    });
  });

  it('ignores a move beyond the visible siblings', () => {
    expect(moveAmongSiblings(articles, 'act-one', 3, visible)).toBeNull();
  });
});
