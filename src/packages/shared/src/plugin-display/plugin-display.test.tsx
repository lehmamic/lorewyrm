import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Theme } from '@lorewyrm/plugin-api';
import type { ThemeMode } from '@lorewyrm/plugin-api/theme';

import { Providers } from '../test/render-app';
import { testBundle } from '../test/test-plugin-host';
import { scopeOf, surfaceOf, testSurface, testTheme } from '../test/themed-plugin';
import { parseTheme } from './parse-theme';
import { PluginDisplay } from './plugin-display';
import { PluginDisplaySurface } from './plugin-display-surface';

const dndTheme: Theme = testBundle('dnd-2024').pack.theme!;
const accentOnly: Theme = {
  tokens: { accent: dndTheme.tokens!.accent, 'accent-text': dndTheme.tokens!['accent-text'] },
  headingFont: 'serif',
};
const unreadable: Theme = {
  ...testTheme,
  tokens: { ...testTheme.tokens, surface: { dark: '#8a8a8a', light: '#8a8a8a' } },
};

async function show(theme: Theme | null, { mode = 'dark' as ThemeMode, surface = PluginDisplaySurface.Panel } = {}) {
  window.localStorage.setItem('dm-tool-theme', mode);
  render(
    <Providers>
      <PluginDisplay theme={theme} surface={surface}>
        <p>Sheet</p>
      </PluginDisplay>
    </Providers>,
  );
  await screen.findByText('Sheet');
}

const frame = () => getComputedStyle(screen.getByText('Sheet').parentElement!);

describe('PluginDisplay', () => {
  it.each<ThemeMode>(['dark', 'light'])('takes the colors of the theme in %s mode', async (mode) => {
    await show(testTheme, { mode });

    expect(surfaceOf(screen.getByText('Sheet'))).toBe(testSurface[mode]);
    expect(frame().display).toBe('block');
  });

  it.each<ThemeMode>(['dark', 'light'])('shows D&D with surface, frame, lines and accent in %s mode', async (mode) => {
    await show(dndTheme, { mode });

    const style = getComputedStyle(scopeOf(screen.getByText('Sheet'))!);
    const { surface, border, divider, accent } = dndTheme.tokens!;
    expect(
      ['--surface', '--border', '--divider', '--accent'].map((name) => style.getPropertyValue(name).trim()),
    ).toEqual([surface, border, divider, accent].map((color) => color?.[mode]));
    expect(frame().display).toBe('block');
  });

  it('always prints in the light colors', async () => {
    await show(testTheme, { surface: PluginDisplaySurface.Print });

    expect(surfaceOf(screen.getByText('Sheet'))).toBe(testSurface.light);
  });

  it.each([PluginDisplaySurface.Bare, PluginDisplaySurface.Print])('paints no frame as %s', async (surface) => {
    await show(testTheme, { surface });

    expect(frame().display).toBe('contents');
  });

  it('adds no panel for a theme with only accent and heading font', async () => {
    await show(accentOnly);

    expect(scopeOf(screen.getByText('Sheet'))).not.toBeNull();
    expect(frame().display).toBe('contents');
  });

  it('keeps the frames of the app for a theme with only a divider', async () => {
    await show({ tokens: { divider: testTheme.tokens!.divider } });

    const style = getComputedStyle(scopeOf(screen.getByText('Sheet'))!);
    expect(style.getPropertyValue('--divider').trim()).toBe(testTheme.tokens!.divider!.dark);
    expect(style.getPropertyValue('--print-frame-border')).toBe('');
    expect(frame().display).toBe('contents');
  });

  it('frames only the outer of two displays', async () => {
    render(
      <Providers>
        <PluginDisplay theme={testTheme}>
          <PluginDisplay theme={testTheme}>
            <p>Sheet</p>
          </PluginDisplay>
        </PluginDisplay>
      </Providers>,
    );
    await screen.findByText('Sheet');

    expect(frame().display).toBe('contents');
  });

  it.each([
    ['without a theme', null],
    ['for a theme that is not readable JSON', parseTheme('not json')],
    ['for a theme that fails the contrast check', unreadable],
    ['for a theme that is not a theme', parseTheme('null')],
  ])('keeps the look of the app as a whole %s', async (_, theme) => {
    await show(theme);

    expect(scopeOf(screen.getByText('Sheet'))).toBeNull();
    expect(frame().display).toBe('contents');
  });
});
