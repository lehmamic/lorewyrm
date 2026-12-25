import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ThemeScope } from '../../theme/theme-scope';
import type { ThemeScopeHeader, ThemeScopeTokens } from '../../theme/theme-scope-tokens';
import { MarkdownView } from './markdown-view';

const sample = [
  '# The Sunken Crown',
  '',
  'A ~~short~~ *long* story with `code`.',
  '',
  '- first',
  '- second',
  '',
  '- [x] done',
  '- [ ] open',
  '',
  '| Name | Role |',
  '| --- | --- |',
  '| Aria | Bard |',
  '',
  '> A quote',
].join('\n');

const text = 'rgb(7, 8, 9)';
const muted = 'rgb(4, 5, 6)';
const linkText = 'rgb(1, 2, 3)';
const withHeader = (header: ThemeScopeHeader | null): ThemeScopeTokens => ({
  accent: linkText,
  accentHover: linkText,
  accentSoft: linkText,
  accentText: linkText,
  brand: linkText,
  brandSoft: linkText,
  fill: null,
  surface: null,
  lines: null,
  header,
});

describe('MarkdownView', () => {
  it('renders Markdown with GitHub extensions', () => {
    render(<MarkdownView>{sample}</MarkdownView>);

    expect(screen.getByRole('heading', { level: 1, name: 'The Sunken Crown' })).toBeInTheDocument();
    expect(screen.getByText('short').tagName).toBe('DEL');
    expect(screen.getByText('long').tagName).toBe('EM');
    expect(screen.getByText('code').tagName).toBe('CODE');
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Aria' })).toBeInTheDocument();
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.getAllByRole('checkbox')[0]).toBeChecked();
    expect(screen.getAllByRole('checkbox')[0]).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'open' })).not.toBeChecked();
    expect(screen.getByText('A quote').closest('blockquote')).toBeInTheDocument();
  });

  it('gives no empty header to a table column without one', async () => {
    const { container } = render(<MarkdownView>{'| Name | |\n|---|---|\n| Aria | Bard |'}</MarkdownView>);

    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it.each([
    ['takes the text color of the header line', '#f0e0d0', 'rgb(240, 224, 208)'],
    ['keeps the accent without a header line', null, 'rgb(1, 2, 3)'],
  ])('%s for a link in a heading and a table head', (_, headerText, color) => {
    const { container } = render(
      <MarkdownView>{'## [Heading](/a)\n\n| [Head](/b) |\n|---|\n| [Cell](/c) |'}</MarkdownView>,
    );
    container.style.setProperty('--accent-text', 'rgb(1, 2, 3)');
    container.style.setProperty('--header-text', headerText);
    const colorOf = (name: string) => getComputedStyle(screen.getByRole('link', { name })).color;

    expect(colorOf('Heading')).toBe(color);
    expect(colorOf('Head')).toBe(color);
    expect(colorOf('Cell')).toBe('rgb(1, 2, 3)');
  });

  it.each([
    ['on a header line', { background: '#301020', text: '#f0e0d0' }],
    ['without a header line', null],
  ])('keeps the colors of inline code in a heading and a table head %s', (_, header) => {
    const { container } = render(
      <ThemeScope tokens={withHeader(header)}>
        <MarkdownView>
          {'## `plain` ~~`gone`~~ [`linked`](/a)\n\n| `head` [`linked head`](/b) |\n|---|\n| [`cell`](/c) |'}
        </MarkdownView>
      </ThemeScope>,
    );
    container.style.setProperty('--text', text);
    container.style.setProperty('--muted', muted);
    const colorOf = (code: string) => getComputedStyle(screen.getByText(code, { selector: 'code' })).color;

    const codes = ['plain', 'head', 'gone', 'linked', 'linked head', 'cell'];
    expect(Object.fromEntries(codes.map((code) => [code, colorOf(code)]))).toEqual({
      plain: text,
      head: text,
      gone: muted,
      linked: linkText,
      'linked head': linkText,
      cell: linkText,
    });
  });

  it('does not render raw HTML', () => {
    const { container } = render(
      <MarkdownView>{'Hello <script>alert(1)</script> <img src="x" onerror="alert(1)"> <b>bold</b>'}</MarkdownView>,
    );

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
  });

  it('removes javascript links', () => {
    render(<MarkdownView>{'[click](javascript:alert(1))'}</MarkdownView>);

    expect(screen.getByText('click')).not.toHaveAttribute('href', expect.stringContaining('javascript'));
  });

  it('shows an image and keeps the alt text of one without a usable address', () => {
    render(<MarkdownView>{'![Map](/images/map.png) ![Lost](javascript:alert(1))'}</MarkdownView>);

    expect(screen.getByAltText('Map')).toHaveAttribute('src', '/images/map.png');
    expect(screen.getByAltText('Lost')).not.toHaveAttribute('src');
  });

  it('opens external links in a new tab and keeps internal links', () => {
    render(<MarkdownView>{'[Wiki](https://example.com) and [World](/worlds/1)'}</MarkdownView>);

    const external = screen.getByRole('link', { name: 'Wiki' });
    expect(external).toHaveAttribute('target', '_blank');
    expect(external).toHaveAttribute('rel', 'noreferrer noopener');

    const internal = screen.getByRole('link', { name: 'World' });
    expect(internal).toHaveAttribute('href', '/worlds/1');
    expect(internal).not.toHaveAttribute('target');
  });

  it('applies custom remark plugins and components', () => {
    const shout = () => (tree: { children: Array<{ type: string; children?: Array<{ value?: string }> }> }) => {
      for (const node of tree.children) {
        for (const child of node.children ?? []) {
          if (child.value) {
            child.value = child.value.toUpperCase();
          }
        }
      }
    };

    render(
      <MarkdownView
        remarkPlugins={[shout]}
        components={{ a: ({ children, href }) => <a href={`/peek?to=${href}`}>{children}</a> }}
      >
        {'hello [there](npc-1)'}
      </MarkdownView>,
    );

    expect(screen.getByText(/HELLO/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'there' })).toHaveAttribute('href', '/peek?to=npc-1');
  });

  it('has no axe violations', async () => {
    const { container } = render(<MarkdownView>{`${sample}\n\n[Wiki](https://example.com)`}</MarkdownView>);

    await expectNoAxeViolations(container);
  });
});
