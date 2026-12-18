import reference from '../../theme/theme-reference.json' with { type: 'json' };
import type { Theme } from '../v1/schema-types';

export type ThemeMode = 'dark' | 'light';

export type NeutralToken = keyof typeof reference.neutral.dark;

export type ThemeToken =
  NeutralToken | 'accent-contrast' | 'accent-hover' | 'accent-filled-hover' | 'accent-soft' | 'brand-soft';

export type ResolvedTheme = {
  tokens: Record<ThemeToken, string>;
  hasAccent: boolean;
  headingFont: NonNullable<Theme['headingFont']>;
};

type ThemeTokenName = keyof NonNullable<Theme['tokens']>;

const black = '#000000';

export const themeModes = ['dark', 'light'] as const satisfies readonly ThemeMode[];

export function channels(color: string): [number, number, number] {
  return [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16)) as [number, number, number];
}

export function mixColors(from: string, to: string, percent: number): string {
  const target = channels(to);
  const mixed = channels(from).map((value, index) =>
    Math.floor((value * (100 - percent) + target[index]! * percent + 50) / 100),
  );
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

export function resolveColors(theme: Theme, mode: ThemeMode): Record<ThemeToken, string> {
  const { mix, tinted, status } = reference;
  const own = (name: ThemeTokenName) => theme.tokens?.[name]?.[mode].toLowerCase();
  const neutral: Record<NeutralToken, string> = { ...reference.neutral[mode] };
  const tint = own('surface-tint');

  if (tint) {
    for (const token of tinted as NeutralToken[]) {
      neutral[token] = mixColors(neutral[token], tint, mix.tint);
    }
    neutral.muted = mixColors(neutral.muted, neutral.text, mix.muted);
    for (const token of status as NeutralToken[]) {
      neutral[token] = mixColors(neutral[token], neutral.text, mix.status);
    }
  }

  const accent = own('accent') ?? neutral.accent;
  const accentText = own('accent-text') ?? own('accent') ?? neutral['accent-text'];
  const brand = own('brand') ?? own('accent') ?? neutral.brand;
  return {
    ...neutral,
    accent,
    'accent-contrast': own('accent-contrast') ?? reference.accentContrast,
    'accent-text': accentText,
    'accent-hover': own('accent-hover') ?? mixColors(accentText, neutral.text, mix.accentHover),
    'accent-filled-hover': mixColors(accent, black, mix.accentFilledHover),
    'accent-soft': own('accent-soft') ?? mixColors(neutral.surface, accent, mix.soft[mode]),
    brand,
    'brand-soft': own('brand-soft') ?? mixColors(neutral.surface, brand, mix.soft[mode]),
  };
}

function translucent(color: string, percent: number): string {
  return `rgb(${channels(color).join(' ')} / ${percent}%)`;
}

export function resolveTheme(theme: Theme, mode: ThemeMode): ResolvedTheme {
  const colors = resolveColors(theme, mode);
  const alpha = reference.mix.soft[mode];
  return {
    tokens: {
      ...colors,
      'accent-soft': theme.tokens?.['accent-soft'] ? colors['accent-soft'] : translucent(colors.accent, alpha),
      'brand-soft': theme.tokens?.['brand-soft'] ? colors['brand-soft'] : translucent(colors.brand, alpha),
    },
    hasAccent: theme.tokens?.accent !== undefined,
    headingFont: theme.headingFont ?? 'sans',
  };
}
