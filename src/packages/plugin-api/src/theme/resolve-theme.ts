import reference from '../../theme/theme-reference.json' with { type: 'json' };
import type { Theme } from '../v1/schema-types.ts';

const { neutral: neutralColors } = reference;

export type ThemeMode = 'dark' | 'light';

export type NeutralToken = keyof typeof neutralColors.dark;

export type ThemeToken =
  | NeutralToken
  | 'accent-contrast'
  | 'accent-hover'
  | 'accent-filled-hover'
  | 'accent-soft'
  | 'brand-soft'
  | 'divider'
  | 'header'
  | 'header-text';

export type ResolvedThemeSurface = {
  surface: string;
  surface2: string;
  surface3: string;
  overlay: string;
  hover: string;
  active: string;
  muted: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
};

export type ResolvedThemeLines = { border: string; borderStrong: string; divider: string };

export type ResolvedThemeHeader = { background: string; text: string };

export type ResolvedTheme = {
  tokens: Record<ThemeToken, string>;
  hasAccent: boolean;
  headingFont: NonNullable<Theme['headingFont']>;
  surface: ResolvedThemeSurface | null;
  lines: ResolvedThemeLines | null;
  header: ResolvedThemeHeader | null;
  hasBorder: boolean;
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

function surfaceColors(surface: string, mode: ThemeMode) {
  const neutral = neutralColors[mode];
  const { surface: steps, onSurface } = reference.mix;
  const raised = (name: keyof (typeof steps)['dark']) => mixColors(surface, neutral.text, steps[mode][name]);
  const readable = (name: NeutralToken) => mixColors(neutral[name], neutral.text, onSurface[mode]);
  return {
    surface,
    'surface-2': raised('surface-2'),
    'surface-3': raised('surface-3'),
    'surface-overlay': raised('surface-overlay'),
    hover: raised('hover'),
    active: raised('active'),
    muted: readable('muted'),
    success: readable('success'),
    warning: readable('warning'),
    danger: readable('danger'),
    info: readable('info'),
  };
}

export function resolveColors(theme: Theme, mode: ThemeMode): Record<ThemeToken, string> {
  const { mix } = reference;
  const own = (name: ThemeTokenName) => theme.tokens?.[name]?.[mode].toLowerCase();
  const neutral = neutralColors[mode];
  const accent = own('accent') ?? neutral.accent;
  const accentText = own('accent-text') ?? own('accent') ?? neutral['accent-text'];
  const brand = own('brand') ?? own('accent') ?? neutral.brand;
  const ownSurface = own('surface');
  const surfaces = ownSurface ? surfaceColors(ownSurface, mode) : null;
  const surface = ownSurface ?? neutral.surface;
  const ownBorder = own('border');
  const border = ownBorder ?? neutral.border;
  return {
    ...neutral,
    ...surfaces,
    border,
    'border-strong': ownBorder ? mixColors(ownBorder, neutral.text, mix.borderStrong[mode]) : neutral['border-strong'],
    divider: own('divider') ?? border,
    header: own('header') ?? surface,
    'header-text': own('header-text') ?? neutral.text,
    accent,
    'accent-contrast': own('accent-contrast') ?? reference.accentContrast,
    'accent-text': accentText,
    'accent-hover': own('accent-hover') ?? mixColors(accentText, neutral.text, mix.accentHover),
    'accent-filled-hover': mixColors(accent, black, mix.accentFilledHover),
    'accent-soft': own('accent-soft') ?? mixColors(surface, accent, mix.soft[mode]),
    brand,
    'brand-soft': own('brand-soft') ?? mixColors(surface, brand, mix.soft[mode]),
  };
}

function translucent(color: string, percent: number): string {
  return `rgb(${channels(color).join(' ')} / ${percent}%)`;
}

function surfaceGroup(colors: Record<ThemeToken, string>): ResolvedThemeSurface {
  const { surface, hover, active, muted, success, warning, danger, info } = colors;
  return {
    surface,
    surface2: colors['surface-2'],
    surface3: colors['surface-3'],
    overlay: colors['surface-overlay'],
    hover,
    active,
    muted,
    success,
    warning,
    danger,
    info,
  };
}

export function resolveTheme(theme: Theme, mode: ThemeMode): ResolvedTheme {
  const colors = resolveColors(theme, mode);
  const alpha = reference.mix.soft[mode];
  const has = (name: ThemeTokenName) => theme.tokens?.[name] !== undefined;
  return {
    tokens: {
      ...colors,
      'accent-soft': theme.tokens?.['accent-soft'] ? colors['accent-soft'] : translucent(colors.accent, alpha),
      'brand-soft': theme.tokens?.['brand-soft'] ? colors['brand-soft'] : translucent(colors.brand, alpha),
    },
    hasAccent: has('accent'),
    headingFont: theme.headingFont ?? 'sans',
    surface: has('surface') ? surfaceGroup(colors) : null,
    lines:
      has('border') || has('divider')
        ? { border: colors.border, borderStrong: colors['border-strong'], divider: colors.divider }
        : null,
    header: has('header') ? { background: colors.header, text: colors['header-text'] } : null,
    hasBorder: has('border'),
  };
}
