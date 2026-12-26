import { createContext, type RefObject, useContext } from 'react';

import type { SheetRest } from '@lorewyrm/plugin-api';

import type { ChosenList } from '../features/chosen-lists';

export type ChoiceChangeRequest = {
  rest?: SheetRest;
  onSaved?: () => void;
  fallbackFocus?: RefObject<HTMLElement | null>;
};

export type ChoiceChanges = {
  lists: readonly ChosenList[] | null;
  changeable: readonly ChosenList[];
  change: (lists: readonly ChosenList[], request?: ChoiceChangeRequest) => void;
};

const ChoiceChangesContext = createContext<ChoiceChanges>({ lists: null, changeable: [], change: () => undefined });

export const ChoiceChangesProvider = ChoiceChangesContext.Provider;

export function useChoiceChanges(): ChoiceChanges {
  return useContext(ChoiceChangesContext);
}
