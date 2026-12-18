import type { AppCommandValues } from '../app-commands';
import type { PlatformStorage } from '../platform/platform';

export const maxStoredRecents = 20;

export type RecentCommand = {
  commandId: string;
  parameters: AppCommandValues;
  title: string;
};

export function commandKey(commandId: string, parameters: AppCommandValues): string {
  const entries = Object.entries(parameters).sort(([a], [b]) => a.localeCompare(b));

  return entries.length === 0 ? commandId : `${commandId}:${JSON.stringify(entries)}`;
}

export function recentStorageKey(userKey: string): string {
  return `dm-tool-recent-commands:${userKey}`;
}

function isRecentCommand(value: unknown): value is RecentCommand {
  const entry = value as RecentCommand | null;

  return (
    typeof entry?.commandId === 'string' &&
    typeof entry.title === 'string' &&
    typeof entry.parameters === 'object' &&
    entry.parameters !== null
  );
}

export function readRecentCommands(storage: PlatformStorage, userKey: string): RecentCommand[] {
  try {
    const stored: unknown = JSON.parse(storage.get(recentStorageKey(userKey)) ?? '[]');
    return Array.isArray(stored) ? stored.filter(isRecentCommand) : [];
  } catch {
    return [];
  }
}

export function rememberCommand(storage: PlatformStorage, userKey: string, command: RecentCommand): RecentCommand[] {
  const key = commandKey(command.commandId, command.parameters);
  const others = readRecentCommands(storage, userKey).filter(
    (recent) => commandKey(recent.commandId, recent.parameters) !== key,
  );
  const next = [command, ...others].slice(0, maxStoredRecents);

  storage.set(recentStorageKey(userKey), JSON.stringify(next));
  return next;
}
