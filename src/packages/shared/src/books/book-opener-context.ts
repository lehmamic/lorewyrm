import { createContext, useContext } from 'react';

import type { BookPosition } from './book-position';

export type OpenBook = (bookId: string, position: BookPosition | null) => void;

export const BookOpenerContext = createContext<OpenBook | null>(null);

export function useBookOpener(): OpenBook | null {
  return useContext(BookOpenerContext);
}
