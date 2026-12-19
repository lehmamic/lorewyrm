import type { ReactNode } from 'react';

import { PrintPaperRoot } from './print-paper.styled';

export type PrintPaperProps = {
  children: ReactNode;
};

export function PrintPaper({ children }: PrintPaperProps) {
  return <PrintPaperRoot data-print-paper>{children}</PrintPaperRoot>;
}
