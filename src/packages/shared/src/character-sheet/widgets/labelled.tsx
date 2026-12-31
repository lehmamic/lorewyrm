import type { ReactNode } from 'react';

import { VisuallyHidden } from '@lorewyrm/design-system';

import { useIsSectionLabel } from '../section-label';
import { FieldBlock, FieldLabel } from '../sheet-field.styled';

type LabelledProps = { label: string; shownLabel?: ReactNode; children: ReactNode };

export function Labelled({ label, shownLabel = label, children }: LabelledProps) {
  const isRepeated = useIsSectionLabel(label);

  return (
    <FieldBlock>
      {isRepeated ? <VisuallyHidden>{label}</VisuallyHidden> : <FieldLabel>{shownLabel}</FieldLabel>}
      {children}
    </FieldBlock>
  );
}
