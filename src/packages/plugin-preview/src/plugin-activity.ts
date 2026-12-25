import { PluginError, type PluginHost } from '@lorewyrm/shared/rule-engine';

import type { PluginProblem } from './protocol';

export type ActivitySnapshot = { openCalls: number; problems: PluginProblem[] };

export type PluginActivity = {
  subscribe: (listener: () => void) => () => void;
  snapshot: () => ActivitySnapshot;
  observe: (host: PluginHost, revision: number) => PluginHost;
};

export function createPluginActivity(report: (problem: PluginProblem) => void): PluginActivity {
  let current: ActivitySnapshot = { openCalls: 0, problems: [] };
  const listeners = new Set<() => void>();

  function update(change: Partial<ActivitySnapshot>) {
    current = { ...current, ...change };
    listeners.forEach((listener) => listener());
  }

  function add(problem: PluginProblem) {
    const isKnown = current.problems.some(
      ({ revision, operation, detail }) =>
        revision === problem.revision && operation === problem.operation && detail === problem.detail,
    );
    if (!isKnown) {
      update({ problems: [...current.problems, problem] });
      report(problem);
    }
  }

  function observe(host: PluginHost, revision: number): PluginHost {
    // Why: dispose rejects what is still open, which is no problem of the plugin.
    let isDisposed = false;

    const watched =
      <A extends unknown[], R>(operation: string, run: (...args: A) => Promise<R>) =>
      async (...args: A): Promise<R> => {
        update({ openCalls: current.openCalls + 1 });
        try {
          return await run(...args);
        } catch (error) {
          if (!isDisposed) {
            add(
              error instanceof PluginError
                ? { revision, operation: error.operation, detail: error.detail }
                : { revision, operation, detail: error instanceof Error ? error.message : String(error) },
            );
          }
          throw error;
        } finally {
          update({ openCalls: current.openCalls - 1 });
        }
      };

    return {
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
        isDisposed = true;
        host.dispose();
      },
    };
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    snapshot: () => current,
    observe,
  };
}
