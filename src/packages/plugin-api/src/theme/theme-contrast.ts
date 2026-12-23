import reference from '../../theme/theme-reference.json' with { type: 'json' };
import type { Theme } from '../v1/schema-types.ts';
import { channels, resolveColors, themeModes, type ThemeToken } from './resolve-theme.ts';

type ContrastPair = {
  foregrounds: ThemeToken[];
  backgrounds: ThemeToken[];
  minimum: number;
  onlyWith?: keyof NonNullable<Theme['tokens']>;
};

function luminance(color: string): number {
  const [red, green, blue] = channels(color).map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(first: string, second: string): number {
  const [darker, lighter] = [luminance(first), luminance(second)].sort((a, b) => a - b) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

export function formatRatio(ratio: number): string {
  return (Math.floor(ratio * 100 + 1e-9) / 100).toFixed(2);
}

export function themeContrastErrors(theme: Theme): string[] {
  const pairs = (reference.pairs as ContrastPair[]).filter((pair) => !pair.onlyWith || theme.tokens?.[pair.onlyWith]);
  return themeModes.flatMap((mode) => {
    const colors = resolveColors(theme, mode);
    return pairs.flatMap(({ foregrounds, backgrounds, minimum }) =>
      foregrounds.flatMap((foreground) =>
        backgrounds.flatMap((background) => {
          const ratio = contrastRatio(colors[foreground], colors[background]);
          return ratio < minimum
            ? [`theme ${mode}: ${foreground} on ${background} is ${formatRatio(ratio)}, needs ${minimum}`]
            : [];
        }),
      ),
    );
  });
}
