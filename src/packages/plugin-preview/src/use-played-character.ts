import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { asLoaded, beginningOf, type PlayedCharacter } from './played-character';
import type { LoadedPackage, PreviewCharacter } from './protocol';

// changed is null while the character is shown as loaded, so that a new build can change it.
type Held = {
  key: string;
  revision: number;
  changed: PlayedCharacter | null;
  requestedStep: string | null;
  failure: string | null;
};

type Input = {
  key: string;
  loaded: LoadedPackage | null;
  source: PreviewCharacter | null;
  requested: { workflow: string | null; step: string | null };
};

export function heldOf(
  key: string,
  { revision, bundle }: LoadedPackage,
  source: PreviewCharacter,
  requested: Input['requested'],
): Held {
  const beginning = beginningOf(bundle.pack, source, requested);
  if ('failure' in beginning) {
    return { key, revision, changed: null, requestedStep: null, failure: beginning.failure };
  }
  const { played, requestedStep } = beginning;
  return { key, revision, changed: played.open ? played : null, requestedStep, failure: null };
}

export function usePlayedCharacter({ key, loaded, source, requested }: Input) {
  const [held, setHeld] = useState<Held | null>(null);
  const isStale = held?.key !== key || (held.failure !== null && held.revision !== loaded?.revision);
  if (loaded && source && isStale) {
    setHeld(heldOf(key, loaded, source, requested));
  }
  const current = held?.key === key ? held : null;
  const played = current && source && !current.failure ? (current.changed ?? asLoaded(source)) : null;

  const latest = useRef(source);
  useLayoutEffect(() => {
    latest.current = source;
  }, [source]);
  const change = useCallback(
    (changeOf: (played: PlayedCharacter) => PlayedCharacter) =>
      setHeld((held) => {
        // Why: a workflow that closes with the character before it must not write into the next one.
        const source = latest.current;
        if (held?.key !== key || !source) {
          return held;
        }
        const before = held.changed ?? asLoaded(source);
        const after = changeOf(before);
        return after === before ? held : { ...held, changed: after };
      }),
    [key],
  );

  return {
    played,
    change,
    begin: setHeld,
    requestedStep: current?.requestedStep ?? null,
    failure: current?.failure ?? null,
  };
}
