import type { ReactNode } from 'react';

import { balancedColumns } from './balanced-columns';
import { CardGrid, CardGridContainer } from './card-fields.styled';

const fittingCounts = [1, 2, 3, 4, 5, 6, 7, 8];

export function CardFields({ count, children }: { count: number; children: ReactNode }) {
  return (
    <CardGridContainer>
      <CardGrid $layouts={fittingCounts.map((fitting) => balancedColumns(count, fitting))}>{children}</CardGrid>
    </CardGridContainer>
  );
}
