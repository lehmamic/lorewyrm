import { useEffect, useState } from 'react';

import { type AppCommand, type AppCommandHit, AppCommandSearchKind } from '../app-commands';

export const minQueryLength = 2;

const queryDelay = 150;

type QueryResult = {
  text: string;
  commands: readonly AppCommand[];
  hits: ReadonlyMap<string, AppCommandHit[]>;
  hasFailed: boolean;
};

export type QueryHits = {
  hitsOf: (command: AppCommand) => AppCommandHit[];
  isCurrent: boolean;
  isLoading: boolean;
  hasFailed: boolean;
};

async function findAll(commands: readonly AppCommand[], text: string): Promise<QueryResult> {
  const hits = new Map<string, AppCommandHit[]>();
  let hasFailed = false;

  await Promise.all(
    commands.map(async ({ id, search }) => {
      if (search?.kind !== AppCommandSearchKind.Query) {
        return;
      }

      try {
        hits.set(id, await search.find(text));
      } catch {
        hasFailed = true;
      }
    }),
  );

  return { text, commands, hits, hasFailed };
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
    hitsOf: (command) => usable?.hits.get(command.id) ?? [],
    isCurrent,
    isLoading: isSearching && !isCurrent,
    hasFailed: isCurrent && !!usable?.hasFailed,
  };
}
