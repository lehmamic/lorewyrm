import type { ThemeScopeLines, ThemeScopeTokens } from '@lorewyrm/design-system';
import type { ResolvedTheme } from '@lorewyrm/plugin-api/theme';

function toLines({ lines, hasBorder }: ResolvedTheme): ThemeScopeLines | null {
  return (
    lines && {
      border: hasBorder ? { color: lines.border, strong: lines.borderStrong } : null,
      divider: lines.divider,
    }
  );
}

export function toThemeScopeTokens(resolved: ResolvedTheme): ThemeScopeTokens {
  const { tokens, hasAccent, surface, header } = resolved;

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
    surface,
    lines: toLines(resolved),
    header,
  };
}
