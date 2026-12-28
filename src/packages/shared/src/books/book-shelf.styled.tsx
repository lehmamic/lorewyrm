import { styled } from 'next-yak';

import { Card } from '@lorewyrm/design-system';

export const ShelfGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(calc(50% - var(--space-4) / 2), calc(var(--space-12) * 4)), 1fr));
  gap: var(--space-4);
`;

export const ShelfCard = styled(Card)`
  && {
    padding: var(--space-3);
  }
`;
