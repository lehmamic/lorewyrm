import { useCallback, useMemo } from 'react';

import type { Entry, FindEntry, PluginPack } from '@dm-tool/system-api';

export function useFindEntry(pack: PluginPack): FindEntry {
  const entries = useMemo(() => new Map<string, Entry>(pack.entries.map((entry) => [entry.id, entry])), [pack]);

  return useCallback((id) => entries.get(id) ?? null, [entries]);
}
