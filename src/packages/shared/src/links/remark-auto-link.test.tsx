import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MarkdownView } from '@lorewyrm/design-system';

import { articleTarget, compendiumTarget, npcTarget } from '../test/link-fixtures';
import { type LinkRules, LinkScopeKind } from './can-link';
import { createLinkMatcher } from './link-matcher';
import { remarkAutoLink } from './remark-auto-link';

const match = createLinkMatcher(
  [npcTarget('adria', 'Adria'), articleTarget('port', 'Port Lantern'), compendiumTarget('x:spell:dart', 'Ember Dart')],
  { reader: 'en' },
);

function linksIn(markdown: string, rules: Partial<LinkRules> = {}) {
  const options = { match, rules: { scope: LinkScopeKind.Campaign, self: null, ...rules } };
  const { container } = render(
    <MarkdownView remarkPlugins={[[remarkAutoLink, options]]} urlTransform={(url) => url}>
      {markdown}
    </MarkdownView>,
  );

  return [...container.querySelectorAll('a[data-quiet]')].map(
    (link) => `${link.textContent}=${link.getAttribute('href')}`,
  );
}

const adria = 'Adria=ref:article:adria';

describe('remarkAutoLink', () => {
  it('links the first mention in the whole text only', () => {
    expect(linksIn('Adria meets **Adria**.\n\n- Adria in Port Lantern')).toEqual([
      adria,
      'Port Lantern=ref:article:port',
    ]);
  });

  it.each([
    ['inline code', '`Adria`'],
    ['a code block', '```\nAdria\n```'],
    ['a link', '[Adria](https://example.com)'],
    ['a link reference', '[Adria][x]\n\n[x]: https://example.com'],
    ['an image', '![Adria](a.png)'],
    ['strong text in a quote', '> **Adria** text'],
    ...[1, 2, 3, 4, 5, 6].map((level) => [`a heading ${level}`, `${'#'.repeat(level)} Adria`]),
  ])('leaves %s alone and links the next mention', (_place, markdown) => {
    expect(linksIn(markdown)).toEqual([]);
    expect(linksIn(`${markdown}\n\nAdria`)).toEqual([adria]);
  });

  it('links inside emphasis, quotes and tables', () => {
    expect(linksIn('**Adria**')).toEqual([adria]);
    expect(linksIn('> Adria')).toEqual([adria]);
    expect(linksIn('| Who |\n| --- |\n| Adria |')).toEqual([adria]);
  });

  it('never links to the entry itself', () => {
    expect(linksIn('Adria in Port Lantern', { self: { kind: 'article', id: 'adria' } })).toEqual([
      'Port Lantern=ref:article:port',
    ]);
  });

  it('links a world text only to world articles', () => {
    expect(linksIn('Adria casts Ember Dart in Port Lantern', { scope: LinkScopeKind.World })).toEqual([
      'Port Lantern=ref:article:port',
    ]);
  });

  it.each(['[her](ref:article:adria)', '[her](/campaigns/c1/articles/adria)', '[her][x]\n\n[x]: ref:article:adria'])(
    'counts %j as a mention',
    (reference) => {
      expect(linksIn(`Adria and ${reference}`)).toEqual([]);
    },
  );

  it('counts an old entry link as a mention', () => {
    expect(linksIn('Ember Dart, see [this](entry:x:spell:dart)')).toEqual([]);
  });

  it('keeps the text unchanged', () => {
    const options = { match, rules: { scope: LinkScopeKind.Campaign, self: null } };
    const { container } = render(
      <MarkdownView remarkPlugins={[[remarkAutoLink, options]]}>{'So Adrias ship, *Port Lantern*!'}</MarkdownView>,
    );

    expect(container).toHaveTextContent('So Adrias ship, Port Lantern!');
  });
});

describe('remarkAutoLink with a replaced entry', () => {
  const renamed = { ...compendiumTarget('x:item:lamp', 'Lamp'), replacedIds: ['x:item:candle'] };
  const options = {
    match: createLinkMatcher([renamed], { reader: 'en' }),
    rules: { scope: LinkScopeKind.Campaign, self: null },
  };

  it('counts a link by a former id as a mention', () => {
    const { container } = render(
      <MarkdownView remarkPlugins={[[remarkAutoLink, options]]} urlTransform={(url) => url}>
        {'[Candle](entry:x:item:candle) and a Lamp'}
      </MarkdownView>,
    );

    expect(container.querySelectorAll('a[data-quiet]')).toHaveLength(0);
  });
});
