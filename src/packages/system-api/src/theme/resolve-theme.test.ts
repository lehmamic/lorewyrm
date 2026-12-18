import { describe, expect, it } from 'vitest';

import reference from '../../theme/theme-reference.json' with { type: 'json' };
import { resolveTheme } from './resolve-theme';

const red = { dark: '#D13438', light: '#b3261e' };

describe('resolveTheme', () => {
  it('keeps the neutral colors without a tint', () => {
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

  it('tints surfaces, borders and muted text and keeps own soft colors', () => {
    const soft = { dark: '#201010', light: '#fff0f0' };
    const { tokens } = resolveTheme({ tokens: { 'surface-tint': red, 'accent-soft': soft } }, 'light');

    expect(tokens.surface).not.toBe(reference.neutral.light.surface);
    expect(tokens.border).not.toBe(reference.neutral.light.border);
    expect(tokens.muted).not.toBe(reference.neutral.light.muted);
    expect(tokens.text).toBe(reference.neutral.light.text);
    expect(tokens['accent-soft']).toBe('#fff0f0');
  });
});
