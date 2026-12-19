import { type AppCommand, AppCommandOrigin, type AppCommandValues } from './app-command';
import { AppCommandError, AppCommandErrorKind } from './app-command-error';
import { findParameterIssue } from './find-parameter-issue';

export type AppCommands = {
  register: (commands: readonly AppCommand[]) => () => void;
  list: () => readonly AppCommand[];
  subscribe: (listener: () => void) => () => void;
  execute: (id: string, parameters?: AppCommandValues, origin?: AppCommandOrigin) => Promise<void>;
};

export function createAppCommands(): AppCommands {
  const registered = new Map<string, AppCommand>();
  const positions = new Map<string, number>();
  const listeners = new Set<() => void>();
  let snapshot: readonly AppCommand[] = [];

  const publish = () => {
    snapshot = [...registered.values()].sort((a, b) => positions.get(a.id)! - positions.get(b.id)!);
    listeners.forEach((listener) => listener());
  };

  return {
    register: (commands) => {
      const ids = new Set(registered.keys());
      for (const { id } of commands) {
        if (ids.has(id)) {
          throw new Error(`The command ${id} is already registered.`);
        }
        ids.add(id);
      }

      for (const command of commands) {
        registered.set(command.id, command);
        if (!positions.has(command.id)) {
          positions.set(command.id, positions.size);
        }
      }
      publish();

      return () => {
        for (const command of commands) {
          if (registered.get(command.id) === command) {
            registered.delete(command.id);
          }
        }
        publish();
      };
    },
    list: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    execute: async (id, parameters = {}, origin = AppCommandOrigin.Person) => {
      const command = registered.get(id);
      if (!command) {
        throw new AppCommandError(AppCommandErrorKind.Unknown, `There is no command ${id}.`);
      }
      if (!command.isAvailable) {
        throw new AppCommandError(AppCommandErrorKind.Unavailable, `The command ${id} is not available here.`);
      }

      const issue = findParameterIssue(command.parameters, parameters);
      if (issue) {
        throw new AppCommandError(
          AppCommandErrorKind.InvalidParameters,
          `The command ${id} got wrong input: ${issue}.`,
        );
      }

      await command.run(parameters, origin);
    },
  };
}
