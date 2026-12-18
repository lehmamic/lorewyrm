import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useErrorToast } from '../feedback/use-error-toast';
import { useMutationQueue } from './use-mutation-queue';

export function useQueuedValues<T>(
  saved: ReadonlyMap<string, T>,
  save: (key: string, value: T) => Promise<unknown>,
  load: (key: string) => Promise<T>,
) {
  const showError = useErrorToast();
  const { enqueue } = useMutationQueue();
  const [drafts, setDrafts] = useState<ReadonlyMap<string, T>>(new Map());
  const values = useMemo(() => new Map([...saved, ...drafts]), [drafts, saved]);
  const latest = useRef(values);
  const tickets = useRef(new Map<string, number>());
  const isMounted = useRef(false);

  useEffect(() => {
    latest.current = values;
  }, [values]);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);

  const change = useCallback(
    (key: string, update: (current: T) => T) => {
      if (!isMounted.current || !latest.current.has(key)) {
        // An undo toast outlives the component, whose value may be outdated by then.
        enqueue(async () => save(key, update(await load(key)))).catch(showError);
        return;
      }

      const next = update(latest.current.get(key)!);
      const ticket = (tickets.current.get(key) ?? 0) + 1;
      tickets.current.set(key, ticket);
      latest.current = new Map([...latest.current, [key, next]]);
      setDrafts((current) => new Map([...current, [key, next]]));
      enqueue(() => save(key, next))
        .catch(showError)
        .finally(() => {
          if (tickets.current.get(key) === ticket) {
            setDrafts((current) => new Map([...current].filter(([candidate]) => candidate !== key)));
          }
        });
    },
    [enqueue, load, save, showError],
  );

  const isSaving = useCallback((key: string) => drafts.has(key), [drafts]);

  return { values, change, isSaving };
}
