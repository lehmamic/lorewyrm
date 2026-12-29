import { useEffect, useState } from 'react';

import { type AppCommand, type AppCommandFound, type AppCommandHit, AppCommandSearchKind } from '../app-commands';

export const minQueryLength = 2;

const queryDelay = 150;

type QueryResult = {
  text: string;
  commands: readonly AppCommand[];
  found: ReadonlyMap<string, AppCommandFound>;
  hasFailed: boolean;
};

export type QueryHits = {
  hitsOf: (command: AppCommand) => AppCommandHit[];
  notLoadedOf: (command: AppCommand) => number;
  isCurrent: boolean;
  isLoading: boolean;
  hasFailed: boolean;
};

async function findAll(commands: readonly AppCommand[], text: string): Promise<QueryResult> {
  const found = new Map<string, AppCommandFound>();
  let hasFailed = false;

  await Promise.all(
    commands.map(async ({ id, search }) => {
      if (search?.kind !== AppCommandSearchKind.Query) {
        return;
      }

      try {
        found.set(id, await search.find(text));
      } catch {
        hasFailed = true;
      }
    }),
  );

  return { text, commands, found, hasFailed };
}

export function useQueryHits(commands: readonly AppCommand[], text: string, isActive: boolean): QueryHits {
  const [result, setResult] = useState<QueryResult | null>(null);
  const isSearching =
    isActive &&
    text.length >= minQueryLength &&
    commands.some(({ search }) => search?.kind === AppCommandSearchKind.Query);

  useEffect(() => {
    if (!isSearching) {
      return;
    }

    let isCancelled = false;
    const timer = window.setTimeout(() => {
      void findAll(commands, text).then((found) => {
        if (!isCancelled) {
          setResult(found);
        }
      });
    }, queryDelay);

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [commands, isSearching, text]);

  const usable = isSearching && result?.commands === commands ? result : null;
  const isCurrent = usable?.text === text;

  return {
    hitsOf: (command) => usable?.found.get(command.id)?.hits ?? [],
    notLoadedOf: ({ id }) => {
      const found = isCurrent ? usable?.found.get(id) : undefined;
      return found ? found.total - found.hits.length : 0;
    },
    isCurrent,
    isLoading: isSearching && !isCurrent,
    hasFailed: isCurrent && !!usable?.hasFailed,
  };
}
