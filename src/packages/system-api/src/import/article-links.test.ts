import { describe, expect, it } from 'vitest';

import { campaignArticleHref, rewriteLinks, worldArticleHref } from '../../../../../tooling/import/article-links.ts';

const articles: Record<string, string> = {
  'world/coast/index': worldArticleHref('w=', 'coast='),
  'world/coast/port (old)': '/port',
  'doc:arc-01/01-plot': campaignArticleHref('c=', 'plot='),
};
const rewrite = (markdown: string, path = 'src/content/world/coast/port.md') =>
  rewriteLinks(markdown, path, (key) => articles[key] ?? null);

describe('rewriteLinks', () => {
  it('links articles of the world and drops the fragment', () => {
    expect(rewrite('To the [coast](index.md#overview "Coast").')).toEqual({
      markdown: 'To the [coast](/worlds/w%3D/wiki/coast%3D).',
      warnings: [],
    });
  });

  it('links from a campaign to its own articles and to the world', () => {
    const path = 'campaigns/arc-01/phase-01/quest.md';

    expect(rewrite('[plot](../01-plot.md), [coast](../../../src/content/world/coast/index.md)', path).markdown).toBe(
      '[plot](/campaigns/c%3D/articles/plot%3D), [coast](/worlds/w%3D/wiki/coast%3D)',
    );
  });

  it('resolves encoded names, brackets and parentheses', () => {
    expect(rewrite('[a [b] c](port%20(old).md) [d](<port (old).md>)').markdown).toBe('[a [b] c](/port) [d](/port)');
  });

  it('turns links without an imported target into text', () => {
    const { markdown, warnings } = rewrite('[**gone**](gone.md), [cards](cards.tex), [out](../../../../../x.md)');

    expect(markdown).toBe('**gone**, cards, out');
    expect(warnings).toHaveLength(3);
  });

  it('removes relative images, also inside a link', () => {
    const { markdown, warnings } = rewrite('A ![map](map.svg)B [![map](map.svg) coast](index.md)');

    expect(markdown).toBe('A B [ coast](/worlds/w%3D/wiki/coast%3D)');
    expect(warnings).toHaveLength(2);
  });

  it('keeps exclamation marks and escaped brackets in a label', () => {
    expect(rewrite('[Run! a \\[b\\] !](index.md)').markdown).toBe('[Run! a \\[b\\] !](/worlds/w%3D/wiki/coast%3D)');
  });

  it('copes with a stray bracket in front of many images', { timeout: 2000 }, () => {
    const { markdown, warnings } = rewrite(`A range [1, 5) of rooms. ${'![map](map.svg) '.repeat(200)}end`);

    expect(markdown).toMatch(/^A range \[1, 5\) of rooms\.\s+end$/);
    expect(warnings).toHaveLength(200);
  });

  it.each([
    '[web](https://example.com/a.md)',
    '![image](https://example.com/a.png)',
    '[mail](mailto:a@example.com)',
    '[here](#part)',
    '[page](/worlds)',
    '`[code](gone.md)`',
    '```\n[code](gone.md)\n```',
  ])('leaves %s alone', (markdown) => {
    expect(rewrite(markdown)).toEqual({ markdown, warnings: [] });
  });
});
