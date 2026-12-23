import { describe, expect, it } from 'vitest';

import vectors from '../../theme/contrast-vectors.json' with { type: 'json' };
import { findPluginDirectories } from '../testing/repository.ts';
import type { Theme } from '../v1/schema-types.ts';
import { mixColors } from './resolve-theme.ts';
import { contrastRatio, formatRatio, themeContrastErrors } from './theme-contrast.ts';

describe('theme contrast', () => {
  it.each(vectors.ratios)('of $foreground on $background is $ratio', ({ foreground, background, ratio }) => {
    expect(formatRatio(contrastRatio(foreground, background))).toBe(ratio);
  });

  it.each(vectors.mixes)('mixes $percent % of $to into $from', ({ from, to, percent, result }) => {
    expect(mixColors(from, to, percent)).toBe(result);
  });

  it.each(vectors.themes)('of $name', ({ theme, errors }) => {
    expect(themeContrastErrors(theme as Theme)).toEqual(errors);
  });

  it.each(findPluginDirectories().map((plugin) => [plugin.bundle.manifest.id, plugin] as const))(
    'of the plugin %s meets WCAG AA',
    (_, plugin) => {
      expect(themeContrastErrors(plugin.bundle.pack.theme ?? {})).toEqual([]);
    },
  );
});
