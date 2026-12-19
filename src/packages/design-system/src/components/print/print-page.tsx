import type { ReactNode } from 'react';

import { PrintPageRoot } from './print-page.styled';

export type PrintPageProps = {
  label: string;
  width: number;
  height: number;
  children: ReactNode;
};

export function PrintPage({ label, width, height, children }: PrintPageProps) {
  return (
    <PrintPageRoot aria-label={label} $width={width} $height={height}>
      {children}
    </PrintPageRoot>
  );
}
