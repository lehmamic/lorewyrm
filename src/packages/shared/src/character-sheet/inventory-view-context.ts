import { createContext, useContext } from 'react';

export type InventoryViewState = {
  search: string;
  onSearchChange: (search: string) => void;
  filter: string | null;
  onFilterChange: (filter: string | null) => void;
};

const InventoryViewContext = createContext<InventoryViewState>({
  search: '',
  onSearchChange: () => undefined,
  filter: null,
  onFilterChange: () => undefined,
});

export const InventoryViewProvider = InventoryViewContext.Provider;

export function useInventoryView(): InventoryViewState {
  return useContext(InventoryViewContext);
}
