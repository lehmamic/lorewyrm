import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Select } from '../components/forms/select';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '../components/overlays/dialog';
import { Sheet, SheetContent, SheetTitle } from '../components/overlays/sheet';
import { expectNoAxeViolations } from '../test/axe';
import { HeadingFont } from './heading-font';
import { ThemeScope } from './theme-scope';
import type { ThemeScopeSurface, ThemeScopeTokens } from './theme-scope-tokens';

const red = 'rgb(209 52 56)';
const tokens: ThemeScopeTokens = {
  accent: red,
  accentHover: red,
  accentSoft: red,
  accentText: red,
  brand: red,
  brandSoft: red,
  fill: { background: red, hover: red, text: red },
  surface: null,
  lines: null,
  header: null,
};

const surface: ThemeScopeSurface = {
  surface: '#101010',
  surface2: '#202020',
  surface3: '#303030',
  overlay: '#404040',
  hover: '#505050',
  active: '#606060',
  muted: '#707070',
  success: '#808080',
  warning: '#909090',
  danger: '#a0a0a0',
  info: '#b0b0b0',
};

const groups: [string, Partial<ThemeScopeTokens>, Record<string, string>][] = [
  [
    'surface',
    { surface },
    { '--surface': '#101010', '--surface-2': '#202020', '--surface-overlay': '#404040', '--muted': '#707070' },
  ],
  [
    'lines',
    { lines: { border: { color: '#111111', strong: '#222222' }, divider: '#333333' } },
    {
      '--border': '#111111',
      '--border-strong': '#222222',
      '--divider': '#333333',
      '--print-frame-border': '#111111',
      '--print-divider': '#333333',
      '--print-divider-strong': '#333333',
    },
  ],
  [
    'header line',
    { header: { background: '#444444', text: '#eeeeee' } },
    { '--header-bg': '#444444', '--header-text': '#eeeeee', '--print-header-bg': '#444444' },
  ],
];

function scopeOf(container: HTMLElement) {
  return container.querySelector<HTMLElement>('[data-theme-scope]');
}

function resolved(element: Element, property: string): string {
  const style = getComputedStyle(element);
  const value = style.getPropertyValue(property).trim();
  return value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => style.getPropertyValue(name).trim());
}

function Content() {
  return (
    <>
      <Select
        aria-label="Class"
        options={[{ value: 'fighter', label: 'Fighter' }]}
        value="fighter"
        onValueChange={() => undefined}
      />
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Text</DialogDescription>
        </DialogContent>
      </Dialog>
      <input aria-label="Name" />
    </>
  );
}

describe('ThemeScope', () => {
  it('declares the tokens and the heading font when themed', async () => {
    document.documentElement.style.setProperty('--font-serif', 'Georgia');
    const { container } = render(
      <ThemeScope tokens={tokens} headingFont={HeadingFont.Serif}>
        <Content />
      </ThemeScope>,
    );
    const scope = scopeOf(container)!;

    expect(resolved(scope, '--accent')).toBe(red);
    expect(resolved(scope, '--on-accent')).toBe(red);
    expect(resolved(scope, '--font-heading')).toBe('Georgia');
    await expectNoAxeViolations(container);
  });

  it('leaves surfaces, text and the background to the app', () => {
    const { container } = render(
      <ThemeScope tokens={tokens} headingFont={HeadingFont.Serif}>
        <Content />
      </ThemeScope>,
    );
    const style = getComputedStyle(scopeOf(container)!);

    for (const token of ['--bg', '--surface', '--border', '--text', '--muted', '--danger']) {
      expect(style.getPropertyValue(token), token).toBe('');
    }
    expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(style.backgroundImage).toBe('none');
  });

  it.each(groups)('declares the %s only when the theme sets it', (_, group, expected) => {
    const themed = render(
      <ThemeScope tokens={{ ...tokens, ...group }}>
        <Content />
      </ThemeScope>,
    );
    for (const [token, value] of Object.entries(expected)) {
      expect(getComputedStyle(scopeOf(themed.container)!).getPropertyValue(token).trim(), token).toBe(value);
    }
    themed.unmount();

    const plain = render(
      <ThemeScope tokens={tokens}>
        <Content />
      </ThemeScope>,
    );
    for (const token of Object.keys(expected)) {
      expect(getComputedStyle(scopeOf(plain.container)!).getPropertyValue(token), token).toBe('');
    }
  });

  it('leaves the frames as they are for a theme with only a divider', () => {
    const { container } = render(
      <ThemeScope tokens={{ ...tokens, lines: { border: null, divider: '#333333' } }}>
        <Content />
      </ThemeScope>,
    );
    const style = getComputedStyle(scopeOf(container)!);

    expect(style.getPropertyValue('--divider').trim()).toBe('#333333');
    for (const token of ['--border', '--border-strong', '--print-frame-border', '--print-card-border']) {
      expect(style.getPropertyValue(token), token).toBe('');
    }
  });

  it('leaves the track of a switched off switch to the app, also for a theme with its own border', () => {
    const lines = { border: { color: '#111111', strong: '#222222' }, divider: '#333333' };
    const { container } = render(
      <ThemeScope tokens={{ ...tokens, surface, lines }}>
        <Content />
      </ThemeScope>,
    );
    const style = getComputedStyle(scopeOf(container)!);

    expect(style.getPropertyValue('--border-strong').trim()).toBe('#222222');
    expect(style.getPropertyValue('--switch-off')).toBe('');
  });

  it('declares nothing without tokens', () => {
    const { container } = render(
      <ThemeScope tokens={null}>
        <Content />
      </ThemeScope>,
    );

    expect(scopeOf(container)).toBeNull();
    expect(getComputedStyle(container.firstElementChild!).getPropertyValue('--accent')).toBe('');
  });

  it('keeps the neutral button fill when the theme has no accent', () => {
    const { container } = render(
      <ThemeScope tokens={{ ...tokens, fill: null }}>
        <Content />
      </ThemeScope>,
    );

    expect(getComputedStyle(scopeOf(container)!).getPropertyValue('--grad-brand')).toBe('');
  });

  it.each([
    ['with the tokens of the theme', tokens, red],
    ['without a theme', null, ''],
  ])('opens overlays on the body %s', async (_, value, accent) => {
    const { container } = render(
      <ThemeScope tokens={value}>
        <Content />
      </ThemeScope>,
    );

    await userEvent.click(screen.getByRole('combobox', { name: 'Class' }));
    expect(container.contains(screen.getByRole('listbox'))).toBe(false);
    expect(getComputedStyle(screen.getByRole('listbox')).getPropertyValue('--accent').trim()).toBe(accent);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(container.contains(screen.getByRole('dialog'))).toBe(false);
    expect(getComputedStyle(screen.getByRole('dialog')).getPropertyValue('--accent').trim()).toBe(accent);
  });

  it('leaves its overlays to assistive technology inside a modal sheet', async () => {
    render(
      <Sheet defaultOpen>
        <SheetContent aria-describedby={undefined}>
          <SheetTitle>Details</SheetTitle>
          <ThemeScope tokens={tokens}>
            <Content />
          </ThemeScope>
        </SheetContent>
      </Sheet>,
    );

    await userEvent.click(screen.getByRole('combobox', { name: 'Class' }));

    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('takes its overlays away with it', () => {
    const { unmount } = render(
      <ThemeScope tokens={tokens}>
        <Content />
      </ThemeScope>,
    );
    unmount();

    expect(document.querySelector('[data-theme-scope]')).toBeNull();
  });

  it('keeps the state of its children when the theme arrives', async () => {
    const { rerender } = render(
      <ThemeScope tokens={null}>
        <Content />
      </ThemeScope>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Mira');

    rerender(
      <ThemeScope tokens={tokens}>
        <Content />
      </ThemeScope>,
    );

    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Mira');
  });
});
