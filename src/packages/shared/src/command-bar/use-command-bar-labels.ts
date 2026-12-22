import { useLingui } from '@lingui/react/macro';

import type { BarGroup } from './command-bar-items';

export function useCommandBarLabels() {
  const { t } = useLingui();
  const groups: Record<BarGroup, string> = {
    next: t`Next session`,
    recent: t`Recent`,
    commands: t`Commands`,
    sessions: t`Sessions`,
    world: t`World`,
    'campaign-content': t`Campaign content`,
    characters: t`Characters`,
    compendium: t`Compendium`,
    campaigns: t`Campaigns`,
    'go-to': t`Go to`,
    character: t`Character`,
    create: t`New`,
    appearance: t`Appearance`,
    agent: t`Agent`,
    page: t`On this page`,
    app: t`App`,
  };

  return { groupLabel: (group: BarGroup) => groups[group] };
}
