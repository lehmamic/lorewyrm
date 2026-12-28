import { styled } from 'next-yak';

import { Button } from '@lorewyrm/design-system';

export const BookNameCell = styled.span`
  display: flex;
  align-items: center;
  gap: var(--space-3);
`;

export const ReadButton = styled(Button)`
  @media (pointer: coarse) {
    min-width: calc(var(--space-12) - var(--space-1));
    min-height: calc(var(--space-12) - var(--space-1));
  }
`;
