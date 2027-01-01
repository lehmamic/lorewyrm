import { describe, expect, it } from 'vitest';

import { linkedTextParts, noteParts } from './note-parts';

describe('linkedTextParts', () => {
  it('reads links to entries and keeps the text between them', () => {
    expect(linkedTextParts('Chosen: [Fire hook](entry:demo:tool:fire-hook), [Sling](entry:demo:tool:sling).')).toEqual([
      { kind: 'text', text: 'Chosen: ' },
      { kind: 'entry', entryId: 'demo:tool:fire-hook', text: 'Fire hook' },
      { kind: 'text', text: ', ' },
      { kind: 'entry', entryId: 'demo:tool:sling', text: 'Sling' },
      { kind: 'text', text: '.' },
    ]);
  });

  it('unescapes brackets and backslashes in a name', () => {
    expect(linkedTextParts('[Rope \\[long\\] \\\\ tarred](entry:demo:tool:rope)')).toEqual([
      { kind: 'entry', entryId: 'demo:tool:rope', text: 'Rope [long] \\ tarred' },
    ]);
  });

  it('links only the innermost brackets, and never an escaped one', () => {
    expect(linkedTextParts('[2 of 3: [Sling](entry:demo:tool:sling)]')).toEqual([
      { kind: 'text', text: '[2 of 3: ' },
      { kind: 'entry', entryId: 'demo:tool:sling', text: 'Sling' },
      { kind: 'text', text: ']' },
    ]);
    const escaped = '\\[Sling](entry:demo:tool:sling)';
    expect(linkedTextParts(escaped)).toEqual([{ kind: 'text', text: escaped }]);
  });

  it('reads no other Markdown', () => {
    const text = '**Bold** [site](https://example.com) [article](ref:article:1)';

    expect(linkedTextParts(text)).toEqual([{ kind: 'text', text }]);
  });
});

describe('noteParts', () => {
  it('converts the measures of the texts and never the id', () => {
    const note = { en: 'Reaches 5 ft. with [Hook of 5 ft.](entry:demo:tool:hook-5)' };

    expect(
      noteParts(
        note,
        ({ en }) => en,
        (text) => text.replaceAll('5', '1.5'),
      ),
    ).toEqual([
      { kind: 'text', text: 'Reaches 1.5 ft. with ' },
      { kind: 'entry', entryId: 'demo:tool:hook-5', text: 'Hook of 1.5 ft.' },
    ]);
  });
});
