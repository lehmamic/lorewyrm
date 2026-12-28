import { SessionLogKind } from '../session-logs/session-log-kind';

type StoryEntryFacts = {
  readonly kind: string;
  readonly isReleased: boolean;
  readonly author: { readonly isViewer: boolean };
};

export function splitStoryEntries<T extends StoryEntryFacts>(entries: ReadonlyArray<T>) {
  return {
    gameMasterLogs: entries.filter(({ kind }) => kind === SessionLogKind.GameMaster),
    playerEntries: entries.filter(({ kind }) => kind !== SessionLogKind.GameMaster),
  };
}

export function isOnlyForViewer({ kind, isReleased, author }: StoryEntryFacts): boolean {
  return kind !== SessionLogKind.GameMaster && author.isViewer && !isReleased;
}
