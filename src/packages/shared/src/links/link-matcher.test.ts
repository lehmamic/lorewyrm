import { describe, expect, it } from 'vitest';

import {
  articleTarget,
  characterTarget,
  compendiumTarget,
  npcTarget,
  statblockTarget,
  translated,
  withForms,
} from '../test/link-fixtures';
import { linkedParts } from './auto-link';
import { LinkScopeKind } from './can-link';
import { createLinkMatcher, createTermListMatcher, type LinkMatcher } from './link-matcher';
import { byPriority, type LinkTarget } from './link-target';

const english = { reader: 'en' };

const shown = (match: LinkMatcher, text: string) =>
  match(text).map(({ start, end, target }) => `${text.slice(start, end)}=${target.id}`);

function found(text: string, ...targets: LinkTarget[]) {
  return shown(createLinkMatcher(targets, english), text);
}

function foundInList(text: string, ...targets: LinkTarget[]) {
  return shown(createTermListMatcher(targets, english, createLinkMatcher(targets, english)), text);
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
  const knot = withForms(compendiumTarget('knot', 'Rope Knot', 'rule'), {
    wordForms: ['Rope Knotting', 'Fussseilknoten'],
  });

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

    expect(found('Vexia', withForms(knot, { wordForms: ['Vexia'] }), npc)).toEqual(['Vexia=npc']);
  });

  it.each([
    ['Die Angriffe der Bande', articleTarget('other', 'Angriff'), 'Angriffe'],
    ['Vexias Ring', npcTarget('other', 'Vexia Thorn'), 'Vexias'],
  ])('never take a name with an ending in %j', (text, other, form) => {
    expect(found(text, withForms(knot, { wordForms: [form] }), other)).toEqual([`${form}=other`]);
  });

  it('stay out of the stop list and under four letters', () => {
    expect(found('Light and Fog.', withForms(knot, { wordForms: ['Light', 'Fog'] }))).toEqual([]);
  });

  it('win against a shorter name at the same place', () => {
    const port = articleTarget('port', 'Port');

    expect(found('Port Lanterns', port, withForms(knot, { wordForms: ['Port Lantern'] }))).toEqual([
      'Port Lanterns=knot',
    ]);
  });

  it('link only the first mention of an entry, in whatever form', () => {
    const match = createLinkMatcher([knot], english);
    const rules = { scope: LinkScopeKind.Compendium, self: null };

    const parts = linkedParts('Fussseilknoten and Rope Knot.', { match, rules }, new Set());

    expect(parts.filter(({ target }) => target).map(({ text }) => text)).toEqual(['Fussseilknoten']);
  });
});

describe('createTermListMatcher', () => {
  const light = withForms(compendiumTarget('light', 'Light Weapon', 'rule'), { listForms: ['Light', 'Aim'] });
  const volley = withForms(compendiumTarget('volley', 'Volley Weapon', 'rule'), { listForms: ['Volley'] });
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

describe('names of several languages', () => {
  const mockery = translated(compendiumTarget('mockery', 'Gehässiger Spott'), 'de', { en: 'Vicious Mockery' });
  const link = (text: string, language: string | null, ...targets: LinkTarget[]) =>
    shown(createLinkMatcher(targets, { text: language, reader: 'de' }), text);

  it.each([null, 'de', 'en'])('links the name of every language in a text of the language %s', (language) => {
    expect(link('Vicious Mockery', language, mockery)).toEqual(['Vicious Mockery=mockery']);
    expect(link('Gehässiger Spott', language, mockery)).toEqual(['Gehässiger Spott=mockery']);
  });

  it('links the aliases and the first name of every language', () => {
    const keeper = npcTarget('keeper', 'Zollwart', {
      texts: [
        { language: 'de', name: 'Zollwart', aliases: ['Der Schlagbaum'] },
        { language: 'en', name: 'Keeper Thorn', aliases: ['The Barrier'] },
      ],
    });

    expect(link('Keeper, The Barrier, Der Schlagbaum', null, keeper)).toEqual([
      'Keeper=keeper',
      'The Barrier=keeper',
      'Der Schlagbaum=keeper',
    ]);
  });

  describe('that lead to different entries', () => {
    const english = translated(npcTarget('english', 'Glutpfeil'), 'de', { en: 'Ember' });
    const german = translated(compendiumTarget('german', 'Ember'), 'de', { en: 'December' });

    it.each([
      ['en', 'english'],
      ['de', 'german'],
      [null, 'german'],
      ['fr', 'german'],
    ])('go by the language of the text %s, else by that of the reader', (language, expected) => {
      expect(link('Ember', language, english, german)).toEqual([`Ember=${expected}`]);
      expect(link('Ember', language, german, english)).toEqual([`Ember=${expected}`]);
    });

    it('never take a name with an ending from the language of the text', () => {
      const giant = translated(compendiumTarget('giant', 'Riese'), 'de', { en: 'Giant' });
      const other = translated(compendiumTarget('other', 'Anderer'), 'de', { en: 'Riesen' });

      expect(link('Drei Riesen', 'de', giant, other)).toEqual(['Riesen=giant']);
      expect(link('Three Riesen', 'en', giant, other)).toEqual(['Riesen=other']);
    });

    it('still go to the longest name', () => {
      const short = translated(compendiumTarget('short', 'Ember'), 'de', { en: 'Short' });
      const long = translated(compendiumTarget('long', 'Glutpfeil'), 'de', { en: 'Ember Dart' });

      expect(link('Ember Dart', 'de', short, long)).toEqual(['Ember Dart=long']);
    });
  });

  it('give a name without a language the rank it has in every language', () => {
    const hero = characterTarget('hero', 'Ember');
    const spell = translated(compendiumTarget('spell', 'Ember'), 'de', { en: 'Dart' });

    expect(link('Ember', 'de', hero, spell)).toEqual(['Ember=hero']);
    expect(link('Ember', 'en', hero, spell)).toEqual(['Ember=hero']);
  });

  it.each([
    ['en', ['Gift=boon']],
    ['de', []],
    [null, []],
  ])('keep to the stop words of their language and of the text in %s', (language, expected) => {
    const boon = translated(compendiumTarget('boon', 'Gabe'), 'de', { en: 'Gift' });
    const light = translated(compendiumTarget('light', 'Licht'), 'de', { en: 'Light' });

    expect(link('Gift, Light, Licht', language, boon, light)).toEqual(expected);
  });

  it.each([
    ['Die Sage vom Magen', 'de', []],
    ['Die Fluten steigen', 'de', []],
    ['A Sage and a Mage', 'en', ['Sage=sage', 'Mage=mage']],
  ])('never take a common word of the language of the text in %j', (text, language, expected) => {
    const sage = translated(compendiumTarget('sage', 'Weiser'), 'de', { en: 'Sage' });
    const mage = translated(compendiumTarget('mage', 'Magier'), 'de', { en: 'Mage' });
    const flute = translated(compendiumTarget('flute', 'Flöte', 'item'), 'de', { en: 'Flute' });

    expect(link(text, language, sage, mage, flute)).toEqual(expected);
  });

  it.each(['de', 'en', null])('link an NPC with one text like before in a text of the language %s', (language) => {
    const raven = translated(npcTarget('raven', 'Raven'), 'de', {});
    const sage = translated(npcTarget('sage', 'Sage'), 'en', {});
    const bird = translated(compendiumTarget('bird', 'Rabe', 'monster'), 'de', { en: 'Raven' });

    expect(link('Raven, Sage', language, raven, sage, bird)).toEqual(['Raven=raven', 'Sage=sage']);
  });

  it('still link an own name that is a common word of another language', () => {
    const sage = translated(articleTarget('sage', 'Die Sage'), 'de', {});
    const brand = characterTarget('brand', 'Brand');

    expect(link('Die Sage von Brand', 'de', sage, brand)).toEqual(['Die Sage=sage', 'Brand=brand']);
    expect(link('Brand waits.', 'en', sage, brand)).toEqual(['Brand=brand']);
  });

  it('take the forms only of the language of the text', () => {
    const knot = compendiumTarget('knot', 'Seilknoten', 'rule');
    const target = {
      ...knot,
      texts: [
        { language: 'de', name: 'Seilknoten', wordForms: ['Fussseilknoten'], listForms: ['Knoten'] },
        { language: 'en', name: 'Rope Knot', wordForms: ['Knotwork'], listForms: ['Knot'] },
      ],
    };
    const list = (text: string, language: string | null) => {
      const reading = { text: language, reader: 'de' };
      return shown(createTermListMatcher([target], reading, createLinkMatcher([target], reading)), text);
    };

    expect(link('Knotwork, Fussseilknoten', 'en', target)).toEqual(['Knotwork=knot']);
    expect(link('Knotwork, Fussseilknoten', null, target)).toEqual(['Fussseilknoten=knot']);
    expect(list('Knot, Knoten', 'en')).toEqual(['Knot=knot']);
    expect(list('Knot, Knoten', null)).toEqual(['Knoten=knot']);
  });
});
