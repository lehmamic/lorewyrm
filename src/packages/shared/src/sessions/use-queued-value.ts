import { useCallback, useEffect, useRef, useState } from 'react';

import { useErrorToast } from '../feedback/use-error-toast';
import { useMutationQueue } from '../relay/use-mutation-queue';

export function useQueuedValue<T>(saved: T, save: (value: T) => Promise<unknown>) {
  const showError = useErrorToast();
  const { enqueue } = useMutationQueue();
  const [draft, setDraft] = useState<{ value: T } | null>(null);
  const value = draft ? draft.value : saved;
  const latest = useRef(value);
  const ticket = useRef(0);

  useEffect(() => {
    latest.current = value;
  }, [value]);

  const change = useCallback(
    (update: (current: T) => T) => {
      const next = update(latest.current);
      const current = ++ticket.current;
      latest.current = next;
      setDraft({ value: next });
      enqueue(() => save(next))
        .catch(showError)
        .finally(() => {
          if (ticket.current === current) {
            setDraft(null);
          }
        });
    },
    [enqueue, save, showError],
  );

  return { value, change };
}
