export type MutationTracker = {
  track: <T>(mutation: Promise<T>) => Promise<T>;
  started: () => number;
  finished: () => number;
  whenIdle: () => Promise<void>;
};

export function createMutationTracker(): MutationTracker {
  const running = new Set<Promise<unknown>>();
  let started = 0;
  let finished = 0;

  return {
    track: (mutation) => {
      started += 1;
      running.add(mutation);
      const settle = () => {
        finished += 1;
        running.delete(mutation);
      };
      mutation.then(settle, settle);
      return mutation;
    },
    started: () => started,
    finished: () => finished,
    whenIdle: async () => {
      while (running.size > 0) {
        await Promise.allSettled(running);
      }
    },
  };
}
