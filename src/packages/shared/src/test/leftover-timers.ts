export function trackTimers(): { clearLeftover: () => void } {
  const started = new Set<ReturnType<typeof globalThis.setTimeout>>();

  globalThis.setTimeout = new Proxy(globalThis.setTimeout, {
    apply(start, self, args) {
      const timer = Reflect.apply(start, self, args) as ReturnType<typeof globalThis.setTimeout>;
      started.add(timer);

      return timer;
    },
  });

  return {
    clearLeftover: () => {
      started.forEach((timer) => clearTimeout(timer));
      started.clear();
    },
  };
}
