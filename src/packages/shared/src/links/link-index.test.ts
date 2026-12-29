import { describe, expect, it } from 'vitest';

import { createLinkIndex } from './link-index';
import { LinkKind } from './link-kind';

const lamp = {
  kind: LinkKind.Compendium,
  id: 'demo:item:lamp',
  replacedIds: ['demo:item:candle'],
  name: 'Lamp',
  aliases: [],
  category: 'item',
  isCampaignArticle: false,
};

describe('createLinkIndex', () => {
  it('finds a compendium target by a former id', () => {
    const index = createLinkIndex({
      campaignId: 'campaign-1',
      worldId: null,
      targets: [lamp],
      types: { loot: [], statblock: [] },
      locale: 'en',
    });

    expect(index.find({ kind: LinkKind.Compendium, id: 'demo:item:candle' })).toEqual(lamp);
    expect(index.find({ kind: LinkKind.Article, id: 'demo:item:candle' })).toBeNull();
  });
});
