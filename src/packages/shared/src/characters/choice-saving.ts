import type { ReactNode } from 'react';

import type { SelectionChange } from '../features/list-selection';

export type ChoiceSaving = {
  // Applies the changes and answers the state of the character after them.
  change: (changes: readonly SelectionChange[]) => Promise<string | null | undefined>;
  // The choices that the character keeps whatever the rule options say now, as JSON.
  keptChoices: (openedAt: number, render: (kept: string | null | undefined) => ReactNode) => ReactNode;
};
