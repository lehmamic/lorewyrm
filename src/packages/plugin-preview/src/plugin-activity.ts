import { PluginError, type PluginHost } from '@lorewyrm/shared/rule-engine';

import type { PluginProblem } from './protocol';

export type ActivitySnapshot = { openCalls: number; problems: PluginProblem[] };

export type PluginActivity = {
  subscribe: (listener: () => void) => () => void;
  snapshot: () => ActivitySnapshot;
  observe: (host: PluginHost, revision: number) => PluginHost;
  reportFailure: (host: PluginHost, operation: string, detail: string) => void;
};

function isSame(a: PluginProblem, b: PluginProblem): boolean {
  return a.revision === b.revision && a.operation === b.operation && a.detail === b.detail;
}

export function createPluginActivity(report: (problem: PluginProblem) => void): PluginActivity {
  let current: ActivitySnapshot = { openCalls: 0, problems: [] };
  let owned: { owner: PluginHost; problem: PluginProblem }[] = [];
  const revisions = new WeakMap<PluginHost, number>();
  const listeners = new Set<() => void>();

  function update(change: Partial<ActivitySnapshot>) {
    current = { ...current, ...change };
    listeners.forEach((listener) => listener());
  }

  function own(next: typeof owned) {
    owned = next;
    const problems = owned.map(({ problem }) => problem);
    update({
      problems: problems.filter((problem, index) => problems.findIndex((other) => isSame(other, problem)) === index),
    });
  }

  function reportFailure(owner: PluginHost, operation: string, detail: string) {
    const revision = revisions.get(owner);
    // Why: dispose rejects what is still open, which is no problem of the plugin.
    if (revision === undefined) {
      return;
    }
    const problem = { revision, operation, detail };
    if (owned.some((other) => other.owner === owner && isSame(other.problem, problem))) {
      return;
    }
    const isKnown = current.problems.some((other) => isSame(other, problem));
    own([...owned, { owner, problem }]);
    if (!isKnown) {
      report(problem);
    }
  }

  function observe(host: PluginHost, revision: number): PluginHost {
    const watched =
      <A extends unknown[], R>(operation: string, run: (...args: A) => Promise<R>) =>
      async (...args: A): Promise<R> => {
        update({ openCalls: current.openCalls + 1 });
        try {
          return await run(...args);
        } catch (error) {
          if (error instanceof PluginError) {
            reportFailure(observed, error.operation, error.detail);
          } else {
            reportFailure(observed, operation, error instanceof Error ? error.message : String(error));
          }
          throw error;
        } finally {
          update({ openCalls: current.openCalls - 1 });
        }
      };

    const observed: PluginHost = {
      load: watched('load', host.load),
      deriveStats: watched('deriveStats', host.deriveStats),
      resolveRoll: watched('resolveRoll', host.resolveRoll),
      validateChoices: watched('validateChoices', host.validateChoices),
      describeRolls: watched('describeRolls', host.describeRolls),
      difficulty: watched('difficulty', host.difficulty),
      options: watched('options', host.options),
      validateStep: watched('validateStep', host.validateStep),
      readStatblock: watched('readStatblock', host.readStatblock),
      describeStatblock: watched('describeStatblock', host.describeStatblock),
      describeOptions: watched('describeOptions', host.describeOptions),
      migrate: watched('migrate', host.migrate),
      dispose: () => {
        revisions.delete(observed);
        if (owned.some(({ owner }) => owner === observed)) {
          own(owned.filter(({ owner }) => owner !== observed));
        }
        host.dispose();
      },
    };
    revisions.set(observed, revision);
    return observed;
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    snapshot: () => current,
    observe,
    reportFailure,
  };
}
