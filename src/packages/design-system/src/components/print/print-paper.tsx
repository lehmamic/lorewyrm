import type { ReactNode } from 'react';

import { type PaperFormat, printAreas, printPageSlack } from './paper-format';
import { PrintPaperRoot } from './print-paper.styled';

export type PrintPaperProps = {
  format: PaperFormat;
  children: ReactNode;
};

export function PrintPaper({ format, children }: PrintPaperProps) {
  const { width, height } = printAreas[format];

  return (
    <PrintPaperRoot data-print-paper={format} $width={width} $height={height} $pageHeight={height - printPageSlack}>
      {children}
    </PrintPaperRoot>
  );
}
