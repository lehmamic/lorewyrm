import type { ReactNode } from 'react';

import { VisuallyHidden } from '@lorewyrm/design-system';

import { useIsSectionLabel } from '../section-label';
import { FieldBlock, FieldLabel } from '../sheet-field.styled';

export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  const isRepeated = useIsSectionLabel(label);

  return (
    <FieldBlock>
      {isRepeated ? <VisuallyHidden>{label}</VisuallyHidden> : <FieldLabel>{label}</FieldLabel>}
      {children}
    </FieldBlock>
  );
}
