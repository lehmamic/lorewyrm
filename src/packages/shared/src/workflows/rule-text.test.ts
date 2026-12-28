import { describe, expect, it } from 'vitest';

import { rulePreview } from './rule-text';

const more = '\n\nIt never goes out.';

describe('rulePreview', () => {
  it.each([
    ['a paragraph', 'You carry a lantern.'],
    ['an emphasised label', '*Origin Feat*\n\nYou carry a lantern.'],
    ['a strong label with emphasis inside', '**Cost: *1* Point**\n\nYou carry a lantern.'],
    ['a heading', '### Lantern\n\nYou carry a lantern.'],
    ['a table', '| Oil | Hours |\n|---|---|\n| 1 | 6 |\n\nYou carry a lantern.'],
    ['several of them', '## Lantern\n\n_Rare_\n\n| A |\n|---|\n\nYou carry a lantern.'],
    ['a label directly above the text', '*Rare*\nYou carry a lantern.'],
  ])('ends with the first prose after %s', (_, text) => {
    expect(rulePreview(text + more)).toBe(text);
  });

  it.each(['*Oil* and *wick* burn.', '**Oil:** burns.'])('takes %s as prose', (text) => {
    expect(rulePreview(text + more)).toBe(text);
  });

  it('is the whole rule when no prose follows', () => {
    expect(rulePreview('*Rare*\n\n| A |\n|---|\n')).toBe('*Rare*\n\n| A |\n|---|');
  });
});
