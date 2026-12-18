import { useEffect } from 'react';

import { useRuleEntries } from './rule-entries-context';

export function useLoadRuleEntries(ids: readonly string[]) {
  const entries = useRuleEntries();
  const key = ids.join(' ');

  useEffect(() => {
    if (key !== '') {
      entries?.load(key.split(' ')).catch(() => undefined);
    }
  }, [entries, key]);
}
