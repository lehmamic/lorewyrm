import { createContext, useContext } from 'react';

export const OwnBooksContext = createContext(false);

export function useIncludeOwnBooks(): boolean {
  return useContext(OwnBooksContext);
}
