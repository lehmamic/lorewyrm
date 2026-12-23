import { describe, expect, it } from 'vitest';

import { untranslated } from './check-translations.ts';

describe('untranslated', () => {
  it('names the messages without a translation', () => {
    expect(
      untranslated(
        'msgid ""\nmsgstr ""\n"Language: de\\n"\n\nmsgid "Save"\nmsgstr "Speichern"\n\nmsgid "Open"\nmsgstr ""\n',
      ),
    ).toEqual(['Open']);
  });

  it('accepts a translation over several lines and an obsolete message', () => {
    expect(untranslated('msgid "Long"\nmsgstr ""\n"Lang"\n\n#~ msgid "Old"\n#~ msgstr ""\n')).toEqual([]);
  });
});
