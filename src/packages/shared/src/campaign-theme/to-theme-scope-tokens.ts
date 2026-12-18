import type { ThemeScopeTokens } from '@dm-tool/design-system';
import type { ResolvedTheme } from '@dm-tool/system-api/theme';

export function toThemeScopeTokens({ tokens, hasAccent }: ResolvedTheme): ThemeScopeTokens {
  return {
    bg: tokens.bg,
    surface: tokens.surface,
    surface2: tokens['surface-2'],
    surface3: tokens['surface-3'],
    surfaceOverlay: tokens['surface-overlay'],
    hover: tokens.hover,
    active: tokens.active,
    border: tokens.border,
    borderStrong: tokens['border-strong'],
    text: tokens.text,
    text2: tokens['text-2'],
    muted: tokens.muted,
    success: tokens.success,
    warning: tokens.warning,
    danger: tokens.danger,
    info: tokens.info,
    accent: tokens.accent,
    accentHover: tokens['accent-hover'],
    accentSoft: tokens['accent-soft'],
    accentText: tokens['accent-text'],
    brand: tokens.brand,
    brandSoft: tokens['brand-soft'],
    fill: hasAccent
      ? { background: tokens.accent, hover: tokens['accent-filled-hover'], text: tokens['accent-contrast'] }
      : null,
  };
}
