import { describe, expect, it } from 'vitest';

import { faultsOf, type SavedArticle, savedUnread } from './translation.ts';

const german: SavedArticle = {
  name: 'Die Schleuse',
  aliases: ['Das Wehr'],
  category: 'Scene',
  parentId: 'plot',
  status: 'Draft',
  summary: 'Ein Wehr',
  content: '## Tor\n\nEs wiegt 1,5 Tonnen, 2W6 Schaden durch [Schmieren](entry:x:spell:grease).\n\n- SG 13',
  role: null,
  references: [{ field: 'location', target: { id: 'town' } }],
  transitions: [{ target: { id: 'next' }, condition: 'wenn es bricht' }],
  npc: null,
  language: 'de',
};
const english: SavedArticle = {
  ...german,
  name: 'The Sluice',
  aliases: ['The Weir'],
  summary: 'A weir',
  content: '## Gate\n\nIt weighs 1.5 tons, 2d6 damage from [Grease](entry:x:spell:grease).\n\n- DC 13',
  language: 'en',
};
const faults = (translation: Partial<SavedArticle>, after: Partial<SavedArticle> = {}) =>
  faultsOf(german, { ...german, ...after }, { ...english, ...translation }, 'en');

describe('faultsOf', () => {
  it('finds nothing in a faithful translation', () => {
    expect(faults({})).toEqual([]);
  });

  it('lets two links change places with their sentence', () => {
    const [one, two] = ['[A](entry:x:a)', '[B](entry:x:b)'];
    const source = { ...german, content: `${one} vor ${two}` };

    expect(faultsOf(source, source, { ...english, content: `${two} after ${one}` }, 'en')).toEqual([]);
  });

  it.each<[string, Partial<SavedArticle>, string]>([
    ['a changed value', { content: english.content!.replace('13', '14') }, 'values of content'],
    ['changed dice', { content: english.content!.replace('2d6', '2d8') }, 'values of content'],
    ['a changed address', { content: english.content!.replace('grease', 'web') }, 'links of content'],
    ['a lost heading', { content: english.content!.replace('## ', '') }, 'form of content'],
    ['a lost field', { summary: null }, 'summary is missing'],
    ['an invented field', { role: 'Keeper' }, 'role is new'],
    ['a lost alias', { aliases: [] }, 'aliases differ in number'],
    ['a text that was never saved', { ...german }, 'there is no text in en'],
  ])('finds %s', (_, translation, fault) => {
    expect(faults(translation)).toEqual([expect.stringContaining(fault)]);
  });

  it.each<[string, Partial<SavedArticle>]>([
    ['content', { content: english.content }],
    ['status', { status: 'Published' }],
    ['references', { references: [] }],
    ['transitions', { transitions: [{ target: { id: 'next' }, condition: 'if it breaks' }] }],
  ])('finds a source that lost its %s', (field, after) => {
    expect(faults({}, after)).toEqual([`${field} of the source changed`]);
  });

  it('compares the stat block and the loot of an NPC, and each of its texts', () => {
    const texts = { appearance: null, background: null, motivation: null, relationships: null, rumours: null };
    const npc = { ...texts, secret: 'Sie nahm 40 Silber.', statblock: { entryId: 'x' }, loot: [{ text: 'Ring' }] };
    const before = { ...german, npc };

    expect(
      faultsOf(
        before,
        { ...before, npc: { ...npc, statblock: null, loot: [] } },
        { ...english, npc: { ...npc, secret: null } },
        'en',
      ),
    ).toEqual(['statblock of the source changed', 'loot of the source changed', 'secret is missing']);
  });
});

describe('savedUnread', () => {
  const call = (name: string, articleId: string, isError = false) => ({ name, input: { articleId }, isError });

  it('names what was saved without a read right before', () => {
    const calls = [
      call('get_article', 'mill'),
      call('get_article', 'ford'),
      call('update_article', 'mill'),
      call('update_article', 'ford'),
      call('get_article', 'weir'),
      call('update_article', 'weir'),
    ];

    expect(savedUnread(calls)).toEqual(['ford']);
  });

  it('counts no call that failed, neither a read nor a save', () => {
    const refusedFirst = [
      call('get_article', 'mill'),
      call('update_article', 'mill', true),
      call('update_article', 'mill'),
    ];

    expect(savedUnread(refusedFirst)).toEqual([]);
    expect(savedUnread([call('get_article', 'mill', true), call('update_article', 'mill')])).toEqual(['mill']);
  });
});
