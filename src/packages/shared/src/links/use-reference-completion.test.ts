import { describe, expect, it } from 'vitest';

import { articleTarget, compendiumTarget, npcTarget } from '../test/link-fixtures';
import { searchTargets } from './use-reference-completion';

const targets = [
  articleTarget('port', 'Port Lantern'),
  compendiumTarget('lantern', 'Lantern Light'),
  npcTarget('vex', 'Vexia Thorn', { aliases: ['The Captain'] }),
];
const idsFor = (query: string) => searchTargets(targets, query).map(({ id }) => id);

describe('searchTargets', () => {
  it('shows names that start with the text before names that contain it', () => {
    expect(idsFor('LANT')).toEqual(['lantern', 'port']);
  });

  it('finds an entry by its alias', () => {
    expect(idsFor('captain')).toEqual(['vex']);
  });

  it('finds an entry by its name in another language', () => {
    const house = articleTarget('toll', 'Zollhaus', {
      texts: [
        { language: 'de', name: 'Zollhaus' },
        { language: 'en', name: 'Toll House' },
      ],
    });

    expect(searchTargets([house], 'toll ho')).toEqual([house]);
  });

  it('offers everything for an empty text, up to the limit', () => {
    expect(idsFor('')).toEqual(['port', 'lantern', 'vex']);
    const many = Array.from({ length: 50 }, (_, index) => articleTarget(`a${index}`, `Article ${index}`));
    expect(searchTargets(many, 'article')).toHaveLength(30);
  });
});
