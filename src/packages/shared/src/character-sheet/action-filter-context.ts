import { createContext, useContext } from 'react';

export type ActionFilterState = { value: string | null; onChange: (value: string | null) => void };

const ActionFilterContext = createContext<ActionFilterState>({ value: null, onChange: () => undefined });

export const ActionFilterProvider = ActionFilterContext.Provider;

export function useActionFilter(): ActionFilterState {
  return useContext(ActionFilterContext);
}
