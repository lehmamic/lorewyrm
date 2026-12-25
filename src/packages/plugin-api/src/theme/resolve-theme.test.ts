import { describe, expect, it } from 'vitest';

import reference from '../../theme/theme-reference.json' with { type: 'json' };
import { resolveTheme, themeModes } from './resolve-theme.ts';

const red = { dark: '#D13438', light: '#b3261e' };

describe('resolveTheme', () => {
  it('keeps the neutral colors without tokens', () => {
    const { tokens, hasAccent, headingFont } = resolveTheme({}, 'light');

    expect(tokens).toMatchObject(reference.neutral.light);
    expect(hasAccent).toBe(false);
    expect(headingFont).toBe('sans');
  });

  it('derives every accent token from the accent', () => {
    const { tokens, hasAccent } = resolveTheme({ tokens: { accent: red } }, 'dark');

    expect(tokens).toMatchObject({
      accent: '#d13438',
      'accent-text': '#d13438',
      'accent-contrast': '#ffffff',
      brand: '#d13438',
      'accent-soft': 'rgb(209 52 56 / 14%)',
      'accent-filled-hover': '#b82e31',
    });
    expect(hasAccent).toBe(true);
  });

  it.each(themeModes)('ignores a surface tint in %s mode', (mode) => {
    const tint = { dark: '#808080', light: '#808080' };

    expect(resolveTheme({ tokens: { accent: red, 'surface-tint': tint } }, mode)).toEqual(
      resolveTheme({ tokens: { accent: red } }, mode),
    );
  });

  it('keeps own soft colors', () => {
    const soft = { dark: '#201010', light: '#fff0f0' };

    expect(resolveTheme({ tokens: { 'accent-soft': soft } }, 'light').tokens['accent-soft']).toBe('#fff0f0');
  });

  it.each(themeModes)('leaves every new group out for an accent only theme in %s mode', (mode) => {
    const resolved = resolveTheme({ tokens: { accent: red }, headingFont: 'serif' }, mode);

    expect(resolved).toMatchObject({ surface: null, lines: null, header: null, hasBorder: false });
    expect(resolved.tokens).toMatchObject({
      surface: reference.neutral[mode].surface,
      muted: reference.neutral[mode].muted,
      border: reference.neutral[mode].border,
    });
  });

  it('derives the surface group from an own surface', () => {
    const paper = { dark: '#221A17', light: '#faf3e3' };

    expect(resolveTheme({ tokens: { surface: paper } }, 'light').surface).toEqual({
      surface: '#faf3e3',
      surface2: '#f3ecdd',
      surface3: '#ece6d8',
      overlay: '#faf3e3',
      hover: '#ece6d8',
      active: '#e5dfd2',
      muted: '#536178',
      success: '#146b39',
      warning: '#934710',
      danger: '#b32327',
      info: '#055989',
    });
    expect(resolveTheme({ tokens: { surface: paper } }, 'dark').surface).toMatchObject({
      surface: '#221a17',
      surface2: '#2a2220',
      overlay: '#2a2220',
    });
  });

  it('draws frames and dividers from a border alone', () => {
    const resolved = resolveTheme({ tokens: { border: { dark: '#5a3a2e', light: '#c9ad7b' } } }, 'light');

    expect(resolved.lines).toEqual({ border: '#c9ad7b', borderStrong: '#b69e73', divider: '#c9ad7b' });
    expect(resolved.hasBorder).toBe(true);
    expect(resolved.surface).toBeNull();
  });

  it('keeps the neutral frames with a divider alone', () => {
    const resolved = resolveTheme({ tokens: { divider: { dark: '#3d2a22', light: '#ddc9a0' } } }, 'dark');

    expect(resolved.lines).toEqual({
      border: reference.neutral.dark.border,
      borderStrong: reference.neutral.dark['border-strong'],
      divider: '#3d2a22',
    });
    expect(resolved.hasBorder).toBe(false);
  });

  it('writes on a header bar with the text color unless the theme names one', () => {
    const header = { dark: '#4a1f1a', light: '#e8d7ae' };
    const headerText = { dark: '#f7e9d0', light: '#4a140f' };

    expect(resolveTheme({ tokens: { header } }, 'light').header).toEqual({
      background: '#e8d7ae',
      text: reference.neutral.light.text,
    });
    expect(resolveTheme({ tokens: { header, 'header-text': headerText } }, 'light').header?.text).toBe('#4a140f');
  });
});
