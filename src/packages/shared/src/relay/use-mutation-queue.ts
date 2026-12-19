import { useCallback, useMemo, useRef, useState } from 'react';

type Task = () => Promise<unknown>;

export type MutationQueue = {
  enqueue: (task: Task) => Promise<void>;
  runWhenIdle: (task: Task) => Promise<void>;
  isProcessing: boolean;
};

export function useMutationQueue(): MutationQueue {
  const [isProcessing, setIsProcessing] = useState(false);
  const pending = useRef(0);
  const last = useRef<Promise<unknown>>(Promise.resolve());

  const enqueue = useCallback((task: Task): Promise<void> => {
    pending.current += 1;
    setIsProcessing(true);

    const run = last.current.then(task).then(() => undefined);
    const settle = () => {
      pending.current -= 1;
      setIsProcessing(pending.current > 0);
    };
    last.current = run.then(settle, settle);

    return run;
  }, []);

  const runWhenIdle = useCallback(
    (task: Task): Promise<void> => (pending.current > 0 ? Promise.resolve() : enqueue(task)),
    [enqueue],
  );

  return useMemo(() => ({ enqueue, runWhenIdle, isProcessing }), [enqueue, isProcessing, runWhenIdle]);
}
