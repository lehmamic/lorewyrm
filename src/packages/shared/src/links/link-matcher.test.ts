import { describe, expect, it } from 'vitest';

import { articleTarget, characterTarget, compendiumTarget, npcTarget, statblockTarget } from '../test/link-fixtures';
import { createLinkMatcher } from './link-matcher';
import { byPriority, type LinkTarget } from './link-target';

function found(text: string, ...targets: LinkTarget[]) {
  return createLinkMatcher(targets)(text).map(({ start, end, target }) => `${text.slice(start, end)}=${target.id}`);
}

describe('createLinkMatcher', () => {
  it.each([
    ['Adria waits.', ['Adria=npc']],
    ['Adrias ship', ['Adrias=npc']],
    ['Adrian waits.', ['Adrian=npc']],
    ['Adriana waits.', []],
    ['adria waits.', []],
    ['XAdria and Adria2', []],
    ['(Adria), "Adria"', ['Adria=npc', 'Adria=npc']],
    ['Café-Adria', ['Adria=npc']],
  ])('matches whole, case-sensitive words with an optional ending in %j', (text, expected) => {
    expect(found(text, npcTarget('npc', 'Adria'))).toEqual(expected);
  });

  it.each(['s', 'es', 'e', 'en', 'n'])('takes the ending %s into the link', (ending) => {
    expect(found(`Die Burg${ending}.`, articleTarget('a', 'Burg'))).toEqual([`Burg${ending}=a`]);
  });

  it('treats umlauts as letters', () => {
    expect(found('Öland, Ölandü, äÖland', articleTarget('a', 'Öland'))).toEqual(['Öland=a']);
  });

  it('prefers the longest name', () => {
    const targets = [articleTarget('port', 'Port'), articleTarget('lantern', 'Port Lantern')];

    expect(found('Port Lantern is a Port.', ...targets)).toEqual(['Port Lantern=lantern', 'Port=port']);
  });

  it('ignores names under four letters and the stop list, also as aliases', () => {
    const targets = [
      articleTarget('a', 'Ulm'),
      compendiumTarget('b', 'Light'),
      npcTarget('c', 'Vex', { aliases: ['Wache'] }),
    ];

    expect(found('Ulm has Light, Vex and a Wache.', ...targets)).toEqual([]);
  });

  it('matches aliases', () => {
    expect(found('The Captain nods.', npcTarget('npc', 'Vexia Thorn', { aliases: ['The Captain'] }))).toEqual([
      'The Captain=npc',
    ]);
  });

  it('matches long first names of npcs and characters only', () => {
    const targets = [
      npcTarget('npc', 'Vexia Thorn'),
      characterTarget('character', 'Brakka Stone'),
      npcTarget('short', 'Mira Stone'),
      npcTarget('title', 'Derwisch Alman'),
      articleTarget('world', 'Harbour Town', { category: 'PERSON' }),
    ];

    expect(found('Vexia, Brakka, Mira, Derwisch, Harbour', ...targets)).toEqual(['Vexia=npc', 'Brakka=character']);
  });

  it('matches names with punctuation', () => {
    expect(found("Read D'Arvit (old).", articleTarget('a', "D'Arvit (old)"))).toEqual(["D'Arvit (old)=a"]);
  });

  it('gives an equal name to the entry with the highest priority', () => {
    const types = { loot: ['item', 'weapon'], statblock: ['monster'] };
    const ordered = [
      npcTarget('z-npc', 'Amber'),
      characterTarget('y', 'Amber'),
      articleTarget('x', 'Amber'),
      articleTarget('w', 'Amber', { isCampaignArticle: true }),
      statblockTarget('v', 'Amber'),
      compendiumTarget('a-rule', 'Amber', 'rule'),
      compendiumTarget('b-spell', 'Amber', 'spell'),
      compendiumTarget('a-item', 'Amber', 'item'),
      compendiumTarget('a-monster', 'Amber', 'monster'),
    ];

    expect(byPriority([...ordered].reverse(), types).map(({ id }) => id)).toEqual(ordered.map(({ id }) => id));
    expect(found('Amber', ...byPriority([...ordered].reverse(), types))).toEqual(['Amber=z-npc']);
  });
});
