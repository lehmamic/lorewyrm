import { createContext, useContext, useEffect } from 'react';

export type PrintDocument = { title: string; lockedCount: number };

export const PrintDocumentContext = createContext<((document: PrintDocument | null) => void) | null>(null);

export type PrintReadyProps = { title: string; lockedCount?: number };

export function PrintReady({ title, lockedCount = 0 }: PrintReadyProps) {
  const setDocument = useContext(PrintDocumentContext);

  useEffect(() => {
    setDocument?.({ title, lockedCount });
    return () => setDocument?.(null);
  }, [lockedCount, setDocument, title]);

  return null;
}
