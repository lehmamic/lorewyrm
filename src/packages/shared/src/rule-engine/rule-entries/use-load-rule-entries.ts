import { useEffect, useState } from 'react';

import type { RuleEntries } from './create-rule-entries';
import { LoadStatus } from './load-status';
import { useRuleEntries } from './rule-entries-context';

type Finished = { entries: RuleEntries; key: string; status: LoadStatus };

export function useLoadRuleEntries(ids: readonly string[]): LoadStatus {
  const entries = useRuleEntries();
  const key = ids.join(' ');
  const [finished, setFinished] = useState<Finished | null>(null);

  useEffect(() => {
    if (key === '' || !entries) {
      return;
    }
    let active = true;
    const finish = (status: LoadStatus) => active && setFinished({ entries, key, status });
    entries.load(key.split(' ')).then(
      () => finish(LoadStatus.Ready),
      () => finish(LoadStatus.Failed),
    );
    return () => {
      active = false;
    };
  }, [entries, key]);

  if (key === '' || !entries) {
    return LoadStatus.Ready;
  }
  return finished?.entries === entries && finished.key === key ? finished.status : LoadStatus.Loading;
}
