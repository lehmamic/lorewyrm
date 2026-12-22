import { useEffect, useState } from 'react';

import type { OptionDescription, OptionDescriptions } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from './plugin-host-context';
import { useRuleEntries } from './rule-entries/rule-entries-context';

const noDescriptions: OptionDescriptions = {};

export function useOptionDescriptions(
  pluginId: string,
  ids: readonly string[],
): (id: string) => OptionDescription | undefined {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const [descriptions, setDescriptions] = useState(noDescriptions);
  const key = ids.join(' ');

  useEffect(() => {
    if (key === '') {
      return;
    }
    let active = true;
    host.describeOptions(pluginId, { entries: [...new Set(key.split(' '))] }, { locale, entries }).then(
      (found) => active && setDescriptions(found),
      () => active && setDescriptions(noDescriptions),
    );
    return () => {
      active = false;
    };
  }, [entries, host, key, locale, pluginId]);

  return (id) => descriptions[id];
}
