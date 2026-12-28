import { useState } from 'react';

import { shownPattern } from './assign-numbers';

type Distributed = { key: string; patterns: readonly number[][]; assign: Record<string, number> };

// Which distribution of each choice is shown. It is replaced only when the numbers stop fitting it.
export function useShownPatterns(choices: readonly Distributed[]) {
  const [last, setLast] = useState<Record<string, number>>({});
  const shown = Object.fromEntries(
    choices.map(({ key, patterns, assign }) => [key, shownPattern(patterns, last[key], assign)]),
  );
  if (choices.some(({ key }) => shown[key] !== last[key])) {
    setLast(shown);
  }

  return {
    patternOf: (key: string) => shown[key]!,
    showPattern: (key: string, index: number) => setLast((current) => ({ ...current, [key]: index })),
  };
}
