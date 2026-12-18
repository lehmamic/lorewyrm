import { describe, expect, it } from 'vitest';

import { excerptOf, plainText } from './plain-text';

describe('plainText', () => {
  it('keeps the words and drops the Markdown', () => {
    expect(
      plainText(
        '## Harbour\n\nFish, **fog** and [smugglers](ref:article:x) with snake_case.\n\n- `one`\n- _two_\n\n> quoted',
      ),
    ).toBe('Harbour Fish, fog and smugglers with snake_case. one two quoted');
  });

  it('drops code blocks, images and table rules', () => {
    expect(plainText('![map](a.png) Text\n\n```\ncode\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |')).toBe(
      'Text A B 1 2',
    );
  });
});

describe('excerptOf', () => {
  it('cuts long texts at a word', () => {
    const excerpt = excerptOf('lantern '.repeat(60));

    expect(excerpt.length).toBeLessThanOrEqual(241);
    expect(excerpt).toMatch(/lantern…$/);
    expect(excerptOf('Short.')).toBe('Short.');
  });
});
