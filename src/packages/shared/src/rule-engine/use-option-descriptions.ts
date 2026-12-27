import { useEffect, useMemo, useState } from 'react';

import type { OptionDescription, OptionDescriptions } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { useMeasures } from '../measures/use-measures';
import { usePluginHost } from './plugin-host-context';
import { useRuleEntries } from './rule-entries/rule-entries-context';

const noDescriptions: OptionDescriptions = {};

export function useAnsweredOptionDescriptions(pluginId: string, ids: readonly string[]): OptionDescriptions | null {
  const host = usePluginHost();
  const { locale } = useLocale();
  const { text } = useMeasures();
  const entries = useRuleEntries() ?? undefined;
  const [descriptions, setDescriptions] = useState<OptionDescriptions | null>(null);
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

  return useMemo(
    () =>
      descriptions &&
      Object.fromEntries(
        Object.entries(descriptions).map(([id, description]) => [
          id,
          {
            ...description,
            ...(description.subtitle ? { subtitle: text(description.subtitle) } : {}),
            ...(description.facts
              ? { facts: description.facts.map((fact) => ({ ...fact, text: text(fact.text) })) }
              : {}),
          },
        ]),
      ),
    [descriptions, text],
  );
}

export function useOptionDescriptions(
  pluginId: string,
  ids: readonly string[],
): (id: string) => OptionDescription | null {
  const descriptions = useAnsweredOptionDescriptions(pluginId, ids);

  return (id) => descriptions && (descriptions[id] ?? {});
}
