import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useErrorToast } from '../feedback/use-error-toast';
import { type MutationQueue, useMutationQueue } from './use-mutation-queue';

export function useQueuedValues<T>(
  saved: ReadonlyMap<string, T>,
  save: (key: string, value: T) => Promise<unknown>,
  load: (key: string) => Promise<T>,
  { loadsBeforeChange = false, queue }: { loadsBeforeChange?: boolean; queue?: MutationQueue } = {},
) {
  const showError = useErrorToast();
  const own = useMutationQueue();
  // Writers that share a queue are saved in the order of their changes
  const { enqueue } = queue ?? own;
  const [drafts, setDrafts] = useState<ReadonlyMap<string, T>>(new Map());
  const values = useMemo(() => new Map([...saved, ...drafts]), [drafts, saved]);
  const latest = useRef(values);
  const [writing, setWriting] = useState<ReadonlyMap<string, number>>(new Map());
  const writes = useRef(writing);
  const lastTicket = useRef(0);
  const tickets = useRef(new Map<string, number>());
  // Keys whose drafts do not know yet what another writer has saved
  const outdated = useRef(new Set<string>());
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

  const settle = useCallback((key: string) => {
    if (!tickets.current.has(key) && !writes.current.get(key)) {
      outdated.current.delete(key);
    }
  }, []);

  const countWrite = useCallback((key: string, difference: 1 | -1) => {
    writes.current = new Map(writes.current).set(key, (writes.current.get(key) ?? 0) + difference);
    setWriting(writes.current);
  }, []);

  const change = useCallback(
    (key: string, update: (current: T) => T) => {
      if (!isMounted.current || !latest.current.has(key)) {
        // An undo toast outlives the component, whose value may be outdated by then.
        enqueue(async () => save(key, update(await load(key)))).catch(showError);
        return;
      }

      const next = update(latest.current.get(key)!);
      const isOutdated = loadsBeforeChange || outdated.current.has(key);
      const ticket = (lastTicket.current += 1);
      tickets.current.set(key, ticket);
      latest.current = new Map([...latest.current, [key, next]]);
      setDrafts((current) => new Map([...current, [key, next]]));
      enqueue(async () => save(key, isOutdated ? update(await load(key)) : next))
        .catch(showError)
        .finally(() => {
          if (tickets.current.get(key) === ticket) {
            tickets.current.delete(key);
            settle(key);
            setDrafts((current) => new Map([...current].filter(([candidate]) => candidate !== key)));
          }
        });
    },
    [enqueue, load, loadsBeforeChange, save, settle, showError],
  );

  const write = useCallback(
    (key: string, task: () => Promise<unknown>) => {
      outdated.current.add(key);
      countWrite(key, 1);
      return enqueue(task).finally(() => {
        countWrite(key, -1);
        settle(key);
      });
    },
    [countWrite, enqueue, settle],
  );

  const isSaving = useCallback((key: string) => drafts.has(key) || Boolean(writing.get(key)), [drafts, writing]);

  // What is changed and not saved yet, also before the next render
  const pending = useCallback((key: string) => (tickets.current.has(key) ? latest.current.get(key) : undefined), []);

  return { values, change, write, isSaving, pending };
}
