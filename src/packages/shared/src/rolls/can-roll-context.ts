import { createContext, useContext } from 'react';

const CanRollContext = createContext(true);

export const CanRollProvider = CanRollContext.Provider;

export function useCanRoll(): boolean {
  return useContext(CanRollContext);
}
