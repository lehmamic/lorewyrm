import { useEffect, useState } from 'react';

import type { HazardAnswer, HazardRequest } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';

export type HazardView = {
  // Null until the rule system has answered
  answer: HazardAnswer | null;
  hasFailed: boolean;
};

const asStored: HazardView = { answer: {}, hasFailed: false };

// Without a plugin or a request the entry stands as it is.
export function useHazardView(pluginId: string | null, request: HazardRequest | null): HazardView {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const [view, setView] = useState<HazardView>({ answer: null, hasFailed: false });
  const key = request && JSON.stringify(request);

  useEffect(() => {
    if (!pluginId || !key) {
      return undefined;
    }
    let active = true;
    host.hazard(pluginId, JSON.parse(key) as HazardRequest, { locale, entries }).then(
      (answer) => active && setView({ answer, hasFailed: false }),
      () => active && setView({ answer: {}, hasFailed: true }),
    );
    return () => {
      active = false;
    };
  }, [entries, host, key, locale, pluginId]);

  return pluginId && key ? view : asStored;
}
