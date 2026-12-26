import '@lorewyrm/design-system/tokens.css';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Avatar, ThemeProvider, Tone } from '@lorewyrm/design-system';
import type { Theme } from '@lorewyrm/plugin-api';
import { findPluginDirectories } from '@lorewyrm/plugin-api/testing/repository';
import { contrastRatio, themeContrastErrors, type ThemeMode, themeModes } from '@lorewyrm/plugin-api/theme';

import { PluginDisplay } from './plugin-display';

type Paint = { channels: number[]; alpha: number };

function paintOf(color: string): Paint {
  const isFraction = color.startsWith('color(srgb ');
  const [red, green, blue, alpha = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
  const channels = [red, green, blue].map((channel) => (channel ?? Number.NaN) * (isFraction ? 255 : 1));
  return { channels, alpha };
}

function hexOver(top: Paint, bottom: Paint): string {
  const mixed = top.channels.map((channel, index) => channel * top.alpha + bottom.channels[index]! * (1 - top.alpha));
  return `#${mixed.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

function unreadableTones(theme: Theme | null, mode: ThemeMode): string[] {
  const tones = Object.values(Tone);
  const { unmount } = render(
    <ThemeProvider initialTheme={mode}>
      <PluginDisplay theme={theme}>
        {tones.map((tone) => (
          <Avatar key={tone} name={tone} tone={tone} />
        ))}
      </PluginDisplay>
    </ThemeProvider>,
  );
  const unreadable = tones.flatMap((tone) => {
    const fill = screen.getByText(tone).parentElement!;
    const { color, backgroundColor } = getComputedStyle(fill);
    const behind = paintOf(getComputedStyle(fill.parentElement!).backgroundColor);
    expect(behind.alpha, 'the avatar hides the surface it stands on').toBe(1);
    const background = hexOver(paintOf(backgroundColor), behind);
    const ratio = contrastRatio(hexOver(paintOf(color), behind), background);
    return ratio >= 4.5 ? [] : [`${tone} ${mode}: ${ratio.toFixed(2)} on ${background}`];
  });
  unmount();
  return unreadable;
}

const plugins = findPluginDirectories().map(({ bundle }) => [bundle.manifest.id, bundle.pack.theme ?? null] as const);

const steps = ['00', '22', '44', '66', '88', 'aa', 'cc', 'ee', 'ff'];
const allColors = steps.flatMap((red) => steps.flatMap((green) => steps.map((blue) => `#${red}${green}${blue}`)));

function allowedThemes(mode: ThemeMode): Theme[] {
  const white = '#ffffff';
  const black = '#000000';
  const highest = { dark: white, light: black };
  return allColors
    .map((color): Theme => {
      const surface = { dark: black, light: white, [mode]: color };
      return {
        tokens: {
          surface,
          accent: highest,
          'accent-contrast': { dark: black, light: white },
          'accent-soft': surface,
          brand: highest,
        },
      };
    })
    .filter((theme) => themeContrastErrors(theme).length === 0);
}

describe.each(themeModes)('initials of an avatar in %s mode', (mode) => {
  it('are readable in every tone on the surfaces of the app', () => {
    expect(unreadableTones(null, mode)).toEqual([]);
  });

  it.each(plugins)('are readable in every tone on the surfaces of the plugin %s', (_, theme) => {
    expect(unreadableTones(theme, mode)).toEqual([]);
  });

  it('are readable on every surface that the contrast check of a theme allows', () => {
    const themes = allowedThemes(mode);

    expect(themes.length).toBeGreaterThan(10);
    expect(themes.flatMap((theme) => unreadableTones(theme, mode))).toEqual([]);
  });
});
