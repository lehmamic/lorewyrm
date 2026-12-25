import { createContext, useContext, useEffect } from 'react';

export type PrintDocument = { title: string; lockedCount: number; lockedNames: string };

export const PrintDocumentContext = createContext<((document: PrintDocument | null) => void) | null>(null);

export type PrintReadyProps = { title: string; lockedCount?: number; lockedNames?: string };

export function PrintReady({ title, lockedCount = 0, lockedNames = '' }: PrintReadyProps) {
  const setDocument = useContext(PrintDocumentContext);

  useEffect(() => {
    setDocument?.({ title, lockedCount, lockedNames });
    return () => setDocument?.(null);
  }, [lockedCount, lockedNames, setDocument, title]);

  return null;
}
