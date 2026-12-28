import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  offeredPicks,
  settleStatblockChoices,
  type StatblockChoice,
  type StatblockData,
  type StatblockPicks,
  type StatblockReadRequest,
  withStatblockChoices,
} from '@lorewyrm/plugin-api';

import { parseJson } from '../compendium/parse-json';
import { useLocale } from '../i18n/locale-provider';
import type { PluginCallOptions, PluginHost } from '../rule-engine/plugin-host';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';

export type StatblockEntryTexts = {
  readonly name: string;
  readonly description?: string | null;
  readonly data?: string | null;
};

export type EntryReading = {
  offered: readonly StatblockChoice[];
  // Only what is offered, so it can be saved and read
  picks: StatblockPicks;
  data: StatblockData | null;
};

export type EntryReadingState = { reading: EntryReading | null; hasFailed: boolean; retry: () => void };

export function useEntryRequest({ name, description, data }: StatblockEntryTexts): StatblockReadRequest {
  return useMemo(() => {
    const parsed = parseJson(data) as StatblockReadRequest['data'] | null;
    return { name, ...(description ? { description } : {}), ...(parsed ? { data: parsed } : {}) };
  }, [data, description, name]);
}

export function settledPicks(
  host: PluginHost,
  pluginId: string,
  request: StatblockReadRequest,
  picks: StatblockPicks,
  options: PluginCallOptions,
) {
  return settleStatblockChoices(
    (choices) => host.statblockChoices(pluginId, withStatblockChoices(request, choices), options),
    picks,
  );
}

export function useEntryStatblock(
  pluginId: string,
  request: StatblockReadRequest,
  picks: StatblockPicks,
): EntryReadingState {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const [state, setState] = useState<Omit<EntryReadingState, 'retry'>>({ reading: null, hasFailed: false });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setState({ reading: null, hasFailed: false });
    setAttempt((current) => current + 1);
  }, []);
  const key = JSON.stringify(picks);

  useEffect(() => {
    let active = true;
    const options = { locale, entries };
    const read = async () => {
      const { offered, choices } = await settledPicks(
        host,
        pluginId,
        request,
        JSON.parse(key) as StatblockPicks,
        options,
      );
      const data = await host
        .readStatblock(pluginId, withStatblockChoices(request, choices), options)
        .catch((error: unknown) => {
          // Without a choice the entry can still be shown as it is
          if (offered.length === 0) {
            return null;
          }
          throw error;
        });
      return { offered, picks: offeredPicks(offered, choices), data };
    };
    read().then(
      (reading) => active && setState({ reading, hasFailed: false }),
      () => active && setState({ reading: null, hasFailed: true }),
    );
    return () => {
      active = false;
    };
  }, [attempt, entries, host, key, locale, pluginId, request]);

  return { ...state, retry };
}
