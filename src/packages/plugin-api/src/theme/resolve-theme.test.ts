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
});
