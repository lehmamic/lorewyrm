import { useCallback, useEffect, useRef, useState } from 'react';

import { useErrorToast } from '../feedback/use-error-toast';
import { useMutationQueue } from './use-mutation-queue';

export function useQueuedValue<T>(saved: T, save: (value: T) => Promise<unknown>, load: () => Promise<T>) {
  const showError = useErrorToast();
  const { enqueue } = useMutationQueue();
  const [draft, setDraft] = useState<{ value: T } | null>(null);
  const value = draft ? draft.value : saved;
  const latest = useRef(value);
  const ticket = useRef(0);
  const isMounted = useRef(false);

  useEffect(() => {
    latest.current = value;
  }, [value]);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);

  const change = useCallback(
    (update: (current: T) => T) => {
      if (!isMounted.current) {
        // An undo toast outlives the component, whose value may be outdated by then.
        enqueue(async () => save(update(await load()))).catch(showError);
        return;
      }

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
    [enqueue, load, save, showError],
  );

  return { value, change, isSaving: draft !== null };
}
