import { useMemo, useState } from 'react';
import { Outlet, useParams } from 'react-router';

import { ThemeScope, useTheme } from '@lorewyrm/design-system';
import type { Theme } from '@lorewyrm/plugin-api';
import { resolveTheme, type ThemeMode } from '@lorewyrm/plugin-api/theme';

import { QueryBoundary } from '../relay/query-boundary';
import { type CampaignTheme, CampaignThemeReader } from './campaign-theme-reader';
import { toThemeScopeTokens } from './to-theme-scope-tokens';

function scopeOf(theme: string | null, mode: ThemeMode) {
  if (!theme) {
    return null;
  }
  try {
    const resolved = resolveTheme(JSON.parse(theme) as Theme, mode);
    return { tokens: toThemeScopeTokens(resolved), headingFont: resolved.headingFont };
  } catch {
    return null;
  }
}

export function CampaignThemeScope() {
  const { campaignId = '' } = useParams();
  const { resolvedTheme } = useTheme();
  const [read, setRead] = useState<CampaignTheme | null>(null);
  const theme = read?.campaignId === campaignId ? read.theme : null;
  const scope = useMemo(() => scopeOf(theme, resolvedTheme), [theme, resolvedTheme]);

  return (
    <>
      <QueryBoundary key={campaignId} fallback={null} errorFallback={null}>
        <CampaignThemeReader campaignId={campaignId} onRead={setRead} />
      </QueryBoundary>
      <ThemeScope tokens={scope?.tokens ?? null} headingFont={scope?.headingFont}>
        <Outlet />
      </ThemeScope>
    </>
  );
}
