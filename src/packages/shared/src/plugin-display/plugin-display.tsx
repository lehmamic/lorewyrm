import { type ReactNode, useContext, useMemo } from 'react';

import { ThemeScope, useTheme } from '@lorewyrm/design-system';
import type { Theme } from '@lorewyrm/plugin-api';
import { resolveTheme, themeContrastErrors, type ThemeMode } from '@lorewyrm/plugin-api/theme';

import { DisplayFrame } from './display-frame';
import { PluginDisplayFrame } from './plugin-display.styled';
import { EdgeToEdgeDisplayContext, InsidePluginDisplayContext } from './plugin-display-context';
import { PluginDisplaySurface } from './plugin-display-surface';
import { toThemeScopeTokens } from './to-theme-scope-tokens';

function scopeOf(theme: Theme | null | undefined, mode: ThemeMode) {
  try {
    if (!theme || themeContrastErrors(theme).length > 0) {
      return null;
    }
    const resolved = resolveTheme(theme, mode);
    return {
      tokens: toThemeScopeTokens(resolved),
      headingFont: resolved.headingFont,
      hasSurface: resolved.surface !== null,
      hasBorder: resolved.hasBorder,
    };
  } catch {
    return null;
  }
}

type PluginDisplayProps = {
  theme: Theme | null | undefined;
  surface?: PluginDisplaySurface;
  children: ReactNode;
};

export function PluginDisplay({ theme, surface = PluginDisplaySurface.Panel, children }: PluginDisplayProps) {
  const { resolvedTheme } = useTheme();
  const isNested = useContext(InsidePluginDisplayContext);
  const isEdgeToEdge = useContext(EdgeToEdgeDisplayContext);
  const mode = surface === PluginDisplaySurface.Print ? 'light' : resolvedTheme;
  const scope = useMemo(() => scopeOf(theme, mode), [theme, mode]);
  const isFramed = surface === PluginDisplaySurface.Panel && !isNested && scope !== null;
  const panel = isEdgeToEdge
    ? scope?.hasSurface && DisplayFrame.EdgeToEdge
    : (scope?.hasSurface || scope?.hasBorder) && DisplayFrame.Panel;

  return (
    <ThemeScope tokens={scope?.tokens ?? null} headingFont={scope?.headingFont}>
      <InsidePluginDisplayContext value={true}>
        <PluginDisplayFrame $frame={(isFramed && panel) || DisplayFrame.None}>{children}</PluginDisplayFrame>
      </InsidePluginDisplayContext>
    </ThemeScope>
  );
}
