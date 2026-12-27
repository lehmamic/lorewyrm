import { describe, expect, it } from 'vitest';

import { articleTarget, characterTarget, compendiumTarget, npcTarget, statblockTarget } from '../test/link-fixtures';
import { linkedParts } from './auto-link';
import { LinkScopeKind } from './can-link';
import { createLinkMatcher, createTermListMatcher, type LinkMatcher } from './link-matcher';
import { byPriority, type LinkTarget } from './link-target';

const shown = (match: LinkMatcher, text: string) =>
  match(text).map(({ start, end, target }) => `${text.slice(start, end)}=${target.id}`);

function found(text: string, ...targets: LinkTarget[]) {
  return shown(createLinkMatcher(targets), text);
}

function foundInList(text: string, ...targets: LinkTarget[]) {
  return shown(createTermListMatcher(targets, createLinkMatcher(targets)), text);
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

describe('word forms', () => {
  const save = compendiumTarget('save', 'Saving Throw', 'rule');
  const knot = { ...save, id: 'knot', name: 'Rope Knot', wordForms: ['Rope Knotting', 'Fussseilknoten'] };

  it.each([
    ['A Rope Knotting contest.', ['Rope Knotting=knot']],
    ['Der Fussseilknotens hält.', ['Fussseilknotens=knot']],
    ['A rope knotting contest.', []],
    ['Rope Knottingly', []],
  ])('links compounds and inflections like the name in %j', (text, expected) => {
    expect(found(text, knot)).toEqual(expected);
  });

  it.each([
    ['name', articleTarget('other', 'Fussseilknoten')],
    ['alias', articleTarget('other', 'Old Harbour', { aliases: ['Fussseilknoten'] })],
  ])('never take the %s of another target, whatever the order of priority', (_, other) => {
    expect(found('Fussseilknoten', knot, other)).toEqual(['Fussseilknoten=other']);
    expect(found('Fussseilknoten', other, knot)).toEqual(['Fussseilknoten=other']);
  });

  it('never take a long first name', () => {
    const npc = npcTarget('npc', 'Vexia Thorn');

    expect(found('Vexia', { ...knot, wordForms: ['Vexia'] }, npc)).toEqual(['Vexia=npc']);
  });

  it.each([
    ['Die Angriffe der Bande', articleTarget('other', 'Angriff'), 'Angriffe'],
    ['Vexias Ring', npcTarget('other', 'Vexia Thorn'), 'Vexias'],
  ])('never take a name with an ending in %j', (text, other, form) => {
    expect(found(text, { ...knot, wordForms: [form] }, other)).toEqual([`${form}=other`]);
  });

  it('stay out of the stop list and under four letters', () => {
    expect(found('Light and Fog.', { ...knot, wordForms: ['Light', 'Fog'] })).toEqual([]);
  });

  it('win against a shorter name at the same place', () => {
    const port = articleTarget('port', 'Port');

    expect(found('Port Lanterns', port, { ...knot, wordForms: ['Port Lantern'] })).toEqual(['Port Lanterns=knot']);
  });

  it('link only the first mention of an entry, in whatever form', () => {
    const match = createLinkMatcher([knot]);
    const rules = { scope: LinkScopeKind.Compendium, self: null };

    const parts = linkedParts('Fussseilknoten and Rope Knot.', { match, rules }, new Set());

    expect(parts.filter(({ target }) => target).map(({ text }) => text)).toEqual(['Fussseilknoten']);
  });
});

describe('createTermListMatcher', () => {
  const light = { ...compendiumTarget('light', 'Light Weapon', 'rule'), listForms: ['Light', 'Aim'] };
  const volley = { ...compendiumTarget('volley', 'Volley Weapon', 'rule'), listForms: ['Volley'] };
  const bow = compendiumTarget('bow', 'Longbow', 'item');

  it('links a list form in a list of terms and never in running text', () => {
    expect(foundInList('Light, Aim', light)).toEqual(['Light=light', 'Aim=light']);
    expect(found('Light the Aim of a Light Weapons master.', light)).toEqual(['Light Weapons=light']);
  });

  it.each([
    ['Volley (80/320 ft.), Light', ['Volley=volley', 'Light=light']],
    ['Volley (Light, 80 ft.), Longbow', ['Volley=volley', 'Longbow=bow']],
    ['Volley (range (80/320 ft.), Light) · Light', ['Volley=volley', 'Light=light']],
    ['Volley · Light', ['Volley=volley', 'Light=light']],
  ])('looks up every item without its parentheses in %j', (text, expected) => {
    expect(foundInList(text, light, volley, bow)).toEqual(expected);
  });

  it('keeps a name that contains a separator', () => {
    const rope = compendiumTarget('rope', 'Rope, long', 'item');

    expect(foundInList('Rope, long, Light', rope, light)).toEqual(['Rope, long=rope', 'Light=light']);
  });

  it('prefers the list form to an entry with this name', () => {
    expect(foundInList('Volley', compendiumTarget('spell', 'Volley', 'spell'), volley)).toEqual(['Volley=volley']);
  });

  it('matches a list form exactly and reads any other item as running text', () => {
    expect(foundInList('light, Lights, Very Light, a Longbow', light, bow)).toEqual(['Longbow=bow']);
  });
});
