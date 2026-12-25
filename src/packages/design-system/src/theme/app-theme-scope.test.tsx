import '../tokens/index.css';

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '../components/overlays/dialog';
import { expectNoAxeViolations } from '../test/axe';
import { AppThemeScope } from './app-theme-scope';
import { ThemeScope } from './theme-scope';
import type { ThemeScopeTokens } from './theme-scope-tokens';

const red = '#d13438';
const tokens: ThemeScopeTokens = {
  accent: red,
  accentHover: red,
  accentSoft: red,
  accentText: red,
  brand: red,
  brandSoft: red,
  fill: { background: red, hover: red, text: red },
  surface: {
    surface: red,
    surface2: red,
    surface3: red,
    overlay: red,
    hover: red,
    active: red,
    muted: red,
    success: red,
    warning: red,
    danger: red,
    info: red,
  },
  lines: { border: { color: red, strong: red }, divider: red },
  header: { background: red, text: red },
};

const overridden = ['--accent', '--surface', '--muted', '--border', '--divider', '--header-bg', '--font-heading'];

const tokensDirectory = join(import.meta.dirname, '../tokens');
const rules = readdirSync(tokensDirectory)
  .filter((file) => file.endsWith('.css'))
  .flatMap((file) => [...readFileSync(join(tokensDirectory, file), 'utf8').matchAll(/([^{}]+)\{([^{}]*)\}/g)])
  .map(([, selectors, body]) => ({
    selectors: selectors!.split(',').map((selector) => selector.trim()),
    declared: [...body!.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]!),
  }));

const declaredBy = (matches: (selector: string) => boolean) =>
  new Set(rules.filter(({ selectors }) => selectors.some(matches)).flatMap(({ declared }) => declared));

const themeScopeCss = readFileSync(join(import.meta.dirname, 'theme-scope.styled.tsx'), 'utf8');
const setByThemeScope = [...themeScopeCss.matchAll(/^\s+(--[a-z0-9-]+):/gm)].map((match) => match[1]!);

describe('AppThemeScope', () => {
  it.each(['dark', 'light'])('goes back to the tokens of the app inside a theme in %s mode', async (mode) => {
    document.documentElement.dataset.theme = mode;
    const { container } = render(
      <ThemeScope tokens={tokens}>
        <AppThemeScope>
          <button type="button">Edit</button>
        </AppThemeScope>
      </ThemeScope>,
    );
    const app = container.querySelector('[data-app-theme]')!;
    const scope = container.querySelector('[data-theme-scope]')!;

    expect(getComputedStyle(scope).getPropertyValue('--accent')).toBe(red);
    expect(getComputedStyle(document.documentElement).getPropertyValue('--accent')).not.toBe('');

    for (const token of overridden) {
      const root = getComputedStyle(document.documentElement).getPropertyValue(token);
      expect(getComputedStyle(app).getPropertyValue(token), token).toBe(root);
    }
    await expectNoAxeViolations(container);
  });

  it('opens its overlays on the body, outside of the theme', async () => {
    const { container } = render(
      <ThemeScope tokens={tokens}>
        <AppThemeScope>
          <Dialog>
            <DialogTrigger>Edit</DialogTrigger>
            <DialogContent>
              <DialogTitle>Title</DialogTitle>
              <DialogDescription>Text</DialogDescription>
            </DialogContent>
          </Dialog>
        </AppThemeScope>
      </ThemeScope>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));

    const dialog = screen.getByRole('dialog');
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.closest('[data-theme-scope]')).toBeNull();
    expect(getComputedStyle(dialog).getPropertyValue('--accent')).toBe(
      getComputedStyle(document.documentElement).getPropertyValue('--accent'),
    );
  });

  it('gets every variable a theme sets back from the token files', () => {
    const dark = declaredBy((selector) => selector === ':root [data-app-theme]');
    const light = declaredBy((selector) => selector === ":root[data-theme='light'] [data-app-theme]");
    const lightRoot = declaredBy((selector) => selector === ":root[data-theme='light']");

    expect(setByThemeScope.length).toBeGreaterThan(30);
    expect(setByThemeScope.filter((token) => !dark.has(token))).toEqual([]);
    expect(setByThemeScope.filter((token) => lightRoot.has(token) && !light.has(token))).toEqual([]);
  });
});
