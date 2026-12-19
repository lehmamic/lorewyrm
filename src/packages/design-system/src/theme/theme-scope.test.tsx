import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Select } from '../components/forms/select';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '../components/overlays/dialog';
import { expectNoAxeViolations } from '../test/axe';
import { HeadingFont } from './heading-font';
import { ThemeScope } from './theme-scope';
import type { ThemeScopeTokens } from './theme-scope-tokens';

const red = 'rgb(209 52 56)';
const tokens: ThemeScopeTokens = {
  accent: red,
  accentHover: red,
  accentSoft: red,
  accentText: red,
  brand: red,
  brandSoft: red,
  fill: { background: red, hover: red, text: red },
};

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
    ['inside the scope', tokens, true],
    ['on the body without a theme', null, false],
  ])('opens overlays %s', async (_, value, isInside) => {
    const { container } = render(
      <ThemeScope tokens={value}>
        <Content />
      </ThemeScope>,
    );

    await userEvent.click(screen.getByRole('combobox', { name: 'Class' }));
    expect(container.contains(screen.getByRole('listbox'))).toBe(isInside);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(container.contains(screen.getByRole('dialog'))).toBe(isInside);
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
