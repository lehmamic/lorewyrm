import { createContext, type RefObject, useContext } from 'react';

import type { OpenChoice, SheetRest, WorkflowStep } from '@lorewyrm/plugin-api';

export type ChangeableChoice = OpenChoice & { step: WorkflowStep; rests: SheetRest[] };

export type ChoiceChangeRequest = {
  isAfterRest?: boolean;
  onSaved?: () => void;
  fallbackFocus?: RefObject<HTMLElement | null>;
};

export type ChoiceChanges = {
  choices: readonly ChangeableChoice[];
  change: (choice: ChangeableChoice, request?: ChoiceChangeRequest) => void;
};

const ChoiceChangesContext = createContext<ChoiceChanges>({ choices: [], change: () => undefined });

export const ChoiceChangesProvider = ChoiceChangesContext.Provider;

export function useChoiceChanges(): ChoiceChanges {
  return useContext(ChoiceChangesContext);
}
