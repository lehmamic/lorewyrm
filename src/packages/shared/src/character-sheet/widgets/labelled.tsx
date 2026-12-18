import type { ReactNode } from 'react';

import { FieldBlock, FieldLabel } from '../sheet-field.styled';

export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <FieldBlock>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </FieldBlock>
  );
}
