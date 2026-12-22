export type MutationTracker = {
  track: <T>(mutation: Promise<T>) => Promise<T>;
  started: () => number;
  whenIdle: () => Promise<void>;
};

export function createMutationTracker(): MutationTracker {
  const running = new Set<Promise<unknown>>();
  let started = 0;

  return {
    track: (mutation) => {
      started += 1;
      running.add(mutation);
      const settle = () => running.delete(mutation);
      mutation.then(settle, settle);
      return mutation;
    },
    started: () => started,
    whenIdle: async () => {
      while (running.size > 0) {
        await Promise.allSettled(running);
      }
    },
  };
}
