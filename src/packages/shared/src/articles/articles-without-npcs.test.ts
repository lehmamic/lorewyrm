import { describe, expect, it } from 'vitest';

import type { ArticleListItem } from './article-list-item';
import { articlesWithoutNpcs } from './articles-without-npcs';

function item(id: string, category: string, parentId: string | null = null, isCampaignArticle = true): ArticleListItem {
  return {
    id,
    parentId,
    name: id,
    category,
    order: null,
    status: 'DRAFT',
    summary: null,
    searchTexts: [],
    isCampaignArticle,
    isPlayed: null,
  };
}

const idsOf = (articles: ArticleListItem[]) => articlesWithoutNpcs(articles).map(({ id }) => id);

describe('articles without NPCs', () => {
  it('leaves out NPCs on every level', () => {
    expect(idsOf([item('plot', 'PLOT'), item('vex', 'PERSON', 'plot'), item('mate', 'PERSON', 'vex')])).toEqual([
      'plot',
    ]);
  });

  it('keeps the NPCs above an article that would be unreachable otherwise', () => {
    expect(idsOf([item('vex', 'PERSON'), item('mate', 'PERSON', 'vex'), item('ship', 'VEHICLE', 'mate')])).toEqual([
      'vex',
      'mate',
      'ship',
    ]);
  });

  it('keeps the people of a world', () => {
    expect(idsOf([item('queen', 'PERSON', null, false)])).toEqual(['queen']);
  });
});
