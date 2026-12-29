import { describe, expect, it } from 'vitest';

import type { ArticleListItem } from './article-list-item';
import {
  ancestorIds,
  applyOrder,
  buildArticleTree,
  descendantIds,
  filterTree,
  moveAmongSiblings,
} from './article-tree';

function item(id: string, overrides: Partial<ArticleListItem> = {}): ArticleListItem {
  return {
    id,
    parentId: null,
    name: id,
    category: 'GENERAL',
    order: null,
    status: 'DRAFT',
    summary: null,
    searchTexts: [],
    isCampaignArticle: false,
    isPlayed: null,
    ...overrides,
  };
}

describe('buildArticleTree', () => {
  it('nests by parent and sorts by order, then category group, then name', () => {
    const tree = buildArticleTree([
      item('zeta', { category: 'GENERAL' }),
      item('alpha', { category: 'PERSON' }),
      item('plot', { category: 'PLOT' }),
      item('first', { order: 0, category: 'GENERAL' }),
      item('child', { parentId: 'alpha' }),
    ]);

    expect(tree.map((entry) => entry.id)).toEqual(['first', 'plot', 'alpha', 'zeta']);
    expect(tree[2]?.children.map((entry) => entry.id)).toEqual(['child']);
  });

  it('puts articles with a missing parent at the top level', () => {
    const tree = buildArticleTree([item('orphan', { parentId: 'deleted' })]);

    expect(tree.map((entry) => entry.id)).toEqual(['orphan']);
  });
});

describe('moveAmongSiblings', () => {
  const articles = [
    item('a', { order: 0 }),
    item('b', { order: 1 }),
    item('c', { order: 2 }),
    item('x', { parentId: 'a' }),
  ];

  it('returns the new sibling order', () => {
    expect(moveAmongSiblings(articles, 'c', 0)).toEqual({ parentId: null, orderedIds: ['c', 'a', 'b'] });
  });

  it('ignores moves out of range or in place', () => {
    expect(moveAmongSiblings(articles, 'a', 0)).toBeNull();
    expect(moveAmongSiblings(articles, 'a', 5)).toBeNull();
  });

  it('applies an order to the list', () => {
    const reordered = applyOrder(articles, ['c', 'a', 'b']);

    expect(buildArticleTree(reordered).map((entry) => entry.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('ancestry', () => {
  const articles = [item('root'), item('mid', { parentId: 'root' }), item('leaf', { parentId: 'mid' })];

  it('finds ancestors and descendants', () => {
    expect(ancestorIds(articles, 'leaf')).toEqual(['mid', 'root']);
    expect([...descendantIds(articles, 'root')]).toEqual(['mid', 'leaf']);
  });
});

describe('a filtered tree', () => {
  const articles = [
    item('root', { order: 0 }),
    item('hidden', { order: 0, parentId: 'root' }),
    item('first', { order: 1, parentId: 'root', status: 'READY' }),
    item('between', { order: 2, parentId: 'root' }),
    item('second', { order: 3, parentId: 'root', status: 'READY' }),
    item('other', { order: 1 }),
  ];
  const ready = filterTree(articles, (article) => article.status === 'READY');

  it('keeps the matches and mutes the ancestors that do not match', () => {
    expect(ready.articles.map((article) => article.id)).toEqual(['root', 'first', 'second']);
    expect([...ready.mutedIds]).toEqual(['root']);
  });

  it('moves among the shown siblings and leaves the others in their place', () => {
    const shownIds = new Set(ready.articles.map((article) => article.id));

    expect(moveAmongSiblings(articles, 'second', 0, shownIds)).toEqual({
      parentId: 'root',
      orderedIds: ['hidden', 'second', 'between', 'first'],
    });
  });
});
