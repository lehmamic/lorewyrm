import { describe, expect, it } from 'vitest';

import type { ArticleListItem } from './article-list-item';
import { playedScenesOf, withoutPlayed } from './played-scenes';

const article = (
  id: string,
  category: string,
  isPlayed: boolean | null,
  parentId: string | null = null,
): ArticleListItem => ({
  id,
  parentId,
  name: id,
  category,
  order: null,
  status: 'DRAFT',
  summary: null,
  searchTexts: [],
  isCampaignArticle: true,
  isPlayed,
});

const ids = (articles: readonly ArticleListItem[]) => articles.map(({ id }) => id);

describe('playedScenesOf', () => {
  it('counts every scene below the plot, side plots and nested scenes included', () => {
    const articles = [
      article('act', 'PLOT', false),
      article('road', 'SCENE', true, 'act'),
      article('camp', 'SCENE', false, 'act'),
      article('side', 'PLOT', false, 'act'),
      article('ring', 'SCENE', true, 'side'),
      article('note', 'GENERAL', null, 'act'),
      article('other', 'SCENE', true),
    ];

    expect(playedScenesOf(articles, 'act')).toEqual({ played: 2, total: 3 });
    expect(playedScenesOf(articles, 'side')).toEqual({ played: 1, total: 1 });
  });

  it('counts nothing for a plot without scenes', () => {
    expect(playedScenesOf([article('act', 'PLOT', false)], 'act')).toEqual({ played: 0, total: 0 });
  });
});

describe('withoutPlayed', () => {
  it('drops a played article together with everything below it', () => {
    const articles = [
      article('act', 'PLOT', true),
      article('road', 'SCENE', true, 'act'),
      article('note', 'GENERAL', null, 'act'),
      article('next', 'PLOT', false),
    ];

    expect(ids(withoutPlayed(articles))).toEqual(['next']);
  });

  it('keeps a played article that has something unplayed further down', () => {
    const articles = [
      article('act', 'PLOT', true),
      article('side', 'PLOT', true, 'act'),
      article('ring', 'SCENE', false, 'side'),
      article('road', 'SCENE', true, 'act'),
    ];

    expect(ids(withoutPlayed(articles))).toEqual(['act', 'side', 'ring']);
  });

  it('keeps an unplayed plot whose scenes are all played, and everything without a mark', () => {
    const articles = [article('act', 'PLOT', false), article('road', 'SCENE', true, 'act'), article('lore', 'G', null)];

    expect(ids(withoutPlayed(articles))).toEqual(['act', 'lore']);
  });
});
