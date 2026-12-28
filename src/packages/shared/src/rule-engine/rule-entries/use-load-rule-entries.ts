import { useEffect, useState } from 'react';

import type { RuleEntries } from './create-rule-entries';
import { LoadStatus } from './load-status';
import { useRuleEntries } from './rule-entries-context';

type Finished = { entries: RuleEntries; key: string; attempt: number; status: LoadStatus };

// Another attempt loads again what failed.
export function useLoadRuleEntries(ids: readonly string[], attempt = 0): LoadStatus {
  const entries = useRuleEntries();
  const key = ids.join(' ');
  const [finished, setFinished] = useState<Finished | null>(null);

  useEffect(() => {
    if (key === '' || !entries) {
      return;
    }
    let active = true;
    const finish = (status: LoadStatus) => active && setFinished({ entries, key, attempt, status });
    entries.load(key.split(' ')).then(
      () => finish(LoadStatus.Ready),
      () => finish(LoadStatus.Failed),
    );
    return () => {
      active = false;
    };
  }, [attempt, entries, key]);

  if (key === '' || !entries || ids.every(entries.isLoaded)) {
    return LoadStatus.Ready;
  }
  return finished?.entries === entries && finished.key === key && finished.attempt === attempt
    ? finished.status
    : LoadStatus.Loading;
}
