import type { ThemeScopeTokens } from '@dm-tool/design-system';
import type { ResolvedTheme } from '@dm-tool/system-api/theme';

export function toThemeScopeTokens({ tokens, hasAccent }: ResolvedTheme): ThemeScopeTokens {
  return {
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
