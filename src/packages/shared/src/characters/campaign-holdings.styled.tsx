import { styled } from 'next-yak';

import { CardContent } from '@lorewyrm/design-system';

export const HoldingsToolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
`;

export const HoldingCardContent = styled(CardContent)`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
`;

export const HoldingCardHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const HoldingList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
`;
