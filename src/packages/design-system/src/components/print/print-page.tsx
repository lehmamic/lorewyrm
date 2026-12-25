import type { ReactNode } from 'react';

import { PrintPageBody, PrintPageFooter, PrintPageRoot } from './print-page.styled';

export type PrintScale = { text: number; x: number; y: number };

export type PrintPageProps = {
  label: string;
  scale: PrintScale;
  footer?: ReactNode;
  children: ReactNode;
};

export function PrintPage({ label, scale, footer, children }: PrintPageProps) {
  return (
    <PrintPageRoot aria-label={label} $text={scale.text} $x={scale.x} $y={scale.y}>
      <PrintPageBody>{children}</PrintPageBody>
      {footer && <PrintPageFooter>{footer}</PrintPageFooter>}
    </PrintPageRoot>
  );
}
