import { useCallback, useMemo } from 'react';

import type { MutationQueue } from './use-mutation-queue';
import { useQueuedValues } from './use-queued-values';

const onlyKey = 'value';

export function useQueuedValue<T>(
  saved: T,
  save: (value: T) => Promise<unknown>,
  load: () => Promise<T>,
  options?: { loadsBeforeChange?: boolean; queue?: MutationQueue },
) {
  const {
    values,
    change: changeValue,
    isSaving,
  } = useQueuedValues(
    useMemo(() => new Map([[onlyKey, saved]]), [saved]),
    useCallback((_key: string, value: T) => save(value), [save]),
    load,
    options,
  );
  const change = useCallback((update: (current: T) => T) => changeValue(onlyKey, update), [changeValue]);

  return { value: values.get(onlyKey)!, change, isSaving: isSaving(onlyKey) };
}
