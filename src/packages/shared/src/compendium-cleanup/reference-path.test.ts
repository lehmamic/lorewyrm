import { describe, expect, it } from 'vitest';

import { ArticleCategory } from '../articles/article-category';
import { referencePath } from './reference-path';

const inCampaign = { targetId: 'x', category: null, campaignId: 'c', worldId: 'w', sessionId: null };

describe('referencePath', () => {
  it.each([
    [{ ...inCampaign, kind: 'CHARACTER' }, '/campaigns/c/characters/x'],
    [{ ...inCampaign, kind: 'CHARACTER', campaignId: null }, '/characters/x'],
    [{ ...inCampaign, kind: 'STATBLOCK' }, '/campaigns/c/statblocks/x'],
    [{ ...inCampaign, kind: 'ARTICLE', category: ArticleCategory.Person }, '/campaigns/c/npcs/x'],
    [{ ...inCampaign, kind: 'ARTICLE', category: ArticleCategory.Geography }, '/campaigns/c/articles/x'],
    [{ ...inCampaign, kind: 'ARTICLE', campaignId: null }, '/worlds/w/wiki/x'],
    [{ ...inCampaign, kind: 'ENCOUNTER' }, '/campaigns/c/encounters/x'],
    [{ ...inCampaign, kind: 'SESSION' }, '/campaigns/c/sessions/x'],
    [{ ...inCampaign, kind: 'SESSION_LOG', sessionId: 's' }, '/campaigns/c/sessions/s?log=x'],
    [{ ...inCampaign, kind: 'CAMPAIGN', targetId: 'c' }, '/campaigns/c'],
    [{ ...inCampaign, kind: 'WORLD', targetId: 'w' }, '/worlds/w'],
    [{ ...inCampaign, kind: 'SOMETHING_NEW' }, null],
  ])('leads from %o to %s', (target, path) => {
    expect(referencePath(target)).toBe(path);
  });
});
