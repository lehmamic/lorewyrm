import { describe, expect, it } from 'vitest';

import type { ArticleListItem } from './article-list-item';
import { runTargetOf } from './run-target';

const article = (id: string, overrides: Partial<ArticleListItem> = {}): ArticleListItem => ({
  id,
  parentId: null,
  name: id,
  category: 'SCENE',
  order: null,
  status: 'DRAFT',
  summary: null,
  searchTexts: [],
  isCampaignArticle: true,
  isPlayed: false,
  ...overrides,
});
const plot = article('plot', { category: 'PLOT' });
const side = article('side', { category: 'PLOT', parentId: 'plot', order: 1 });
const last = article('last', { parentId: 'plot', order: 2 });
const inSide = article('in-side', { parentId: 'side' });
const first = article('first', { parentId: 'plot', order: 0 });
const elsewhere = article('elsewhere');
const all = [plot, side, last, inSide, first, elsewhere];
const played = (...ids: string[]) => all.map((item) => (ids.includes(item.id) ? { ...item, isPlayed: true } : item));

describe('runTargetOf', () => {
  it('takes a scene itself, also a played one', () => {
    expect(runTargetOf(last, played('last'))).toEqual({
      scene: { id: 'last', name: 'last' },
      sceneIds: new Set(['last']),
    });
  });

  it.each([
    [[], 'first'],
    [['first'], 'in-side'],
    [['first', 'in-side'], 'last'],
    [['first', 'in-side', 'last'], 'first'],
  ])('takes the first scene of a plot in the order of the tree that is not played (%s)', (playedIds, expected) => {
    expect(runTargetOf(plot, played(...playedIds))).toEqual({
      scene: { id: expected, name: expected },
      sceneIds: new Set(['first', 'in-side', 'last']),
    });
  });

  it('has none for a plot without scenes and for other articles', () => {
    expect(runTargetOf(plot, [plot, elsewhere])).toBeNull();
    expect(runTargetOf(article('notes', { category: 'GENERAL' }), all)).toBeNull();
  });
});
