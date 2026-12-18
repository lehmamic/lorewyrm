import { useEffect, useState } from 'react';

import { type AppCommand, type AppCommandHit, AppCommandSearchKind } from '../app-commands';

type ListResult = {
  command: AppCommand;
  hits: AppCommandHit[];
  next: AppCommandHit | null;
  hasFailed: boolean;
};

export type ListHits = {
  hitsOf: (command: AppCommand) => AppCommandHit[];
  nextOf: (command: AppCommand) => AppCommandHit | null;
  isLoaded: (command: AppCommand) => boolean;
  isLoading: boolean;
  hasFailed: boolean;
};

async function loadList(command: AppCommand): Promise<Pick<ListResult, 'hits' | 'next'>> {
  const { search } = command;
  if (search?.kind !== AppCommandSearchKind.List) {
    return { hits: [], next: null };
  }

  const [hits, next] = await Promise.all([search.load(), search.next?.() ?? null]);
  return { hits, next };
}

export function useListHits(commands: readonly AppCommand[], isActive: boolean): ListHits {
  const [results, setResults] = useState<ReadonlyMap<string, ListResult>>(new Map());

  useEffect(() => {
    if (!isActive) {
      return;
    }

    let isCancelled = false;
    const store = (id: string, toResult: (previous: ListResult | undefined) => ListResult) => {
      if (!isCancelled) {
        setResults((current) => new Map(current).set(id, toResult(current.get(id))));
      }
    };

    for (const command of commands) {
      if (command.search?.kind === AppCommandSearchKind.List) {
        loadList(command).then(
          (loaded) => store(command.id, () => ({ ...loaded, command, hasFailed: false })),
          () =>
            store(command.id, (previous) => ({
              hits: previous?.hits ?? [],
              next: previous?.next ?? null,
              command,
              hasFailed: true,
            })),
        );
      }
    }

    return () => {
      isCancelled = true;
    };
  }, [commands, isActive]);

  const listCommands = commands.filter(({ search }) => search?.kind === AppCommandSearchKind.List);

  return {
    hitsOf: (command) => results.get(command.id)?.hits ?? [],
    nextOf: (command) => results.get(command.id)?.next ?? null,
    isLoaded: (command) => {
      const result = results.get(command.id);
      return result?.command === command && !result.hasFailed;
    },
    isLoading: listCommands.some((command) => results.get(command.id)?.command !== command),
    hasFailed: listCommands.some((command) => results.get(command.id)?.hasFailed),
  };
}
