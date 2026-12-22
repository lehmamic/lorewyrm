import { describe, expect, it } from 'vitest';

import {
  entryRefHref,
  entryRefKey,
  entryRefMarkdown,
  mentionedEntry,
  parseEntryRef,
  parseEntryRefKey,
} from './entry-ref';
import { LinkKind } from './link-kind';

describe('entry references', () => {
  it.each(['dnd-2024:spell:ember-dart', 'QXJ0aWNsZQ==', 'a/b+c', '100%', 'with (parens) and space', 'ä:ö'])(
    'round trips the id %j',
    (id) => {
      const href = entryRefHref({ kind: LinkKind.Compendium, id });

      expect(href).not.toMatch(/[()\s]/);
      expect(parseEntryRef(href)).toEqual({ kind: LinkKind.Compendium, id });
    },
  );

  it('reads an old entry link as a compendium reference', () => {
    expect(parseEntryRef('entry:dnd-2024:spell:ember-dart')).toEqual({
      kind: LinkKind.Compendium,
      id: 'dnd-2024:spell:ember-dart',
    });
  });

  it.each([undefined, '', 'ref:', 'ref:article', 'ref:article:', 'ref:dragon:1', 'ref:article:%E0%A4%A', 'https://x'])(
    'refuses %j',
    (href) => {
      expect(parseEntryRef(href)).toBeNull();
    },
  );

  it.each([
    ['/campaigns/c1/articles/QQ%3D%3D', 'QQ=='],
    ['/campaigns/c1/plan/a1?x=1', 'a1'],
    ['/campaigns/c1/npcs/a1', 'a1'],
    ['/worlds/w1/wiki/a1#top', 'a1'],
  ])('sees the article behind the path %s', (href, id) => {
    expect(mentionedEntry(href)).toEqual({ kind: LinkKind.Article, id });
  });

  it('escapes brackets in the name', () => {
    expect(entryRefMarkdown('A [b] \\', { kind: LinkKind.Article, id: 'a1' })).toBe('[A \\[b\\] \\\\](ref:article:a1)');
  });

  it('reads its key back, also when the id has a colon', () => {
    const reference = { kind: LinkKind.Compendium, id: 'dnd-2024:spell:ember-dart' };

    expect(parseEntryRefKey(entryRefKey(reference))).toEqual(reference);
  });

  it.each(['', 'compendium:', 'dragon:1', 'article'])('has no entry for the key %j', (key) => {
    expect(parseEntryRefKey(key)).toBeNull();
  });
});
