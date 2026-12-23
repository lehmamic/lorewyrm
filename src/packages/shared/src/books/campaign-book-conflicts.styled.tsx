import { styled } from 'next-yak';

import { AccordionTrigger } from '@lorewyrm/design-system';

export const ConflictTrigger = styled(AccordionTrigger)`
  font-size: var(--font-size-sm);
`;

export const ConflictList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const ConflictRow = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-1) var(--space-4);
  min-width: 0;
`;

export const ConflictLinks = styled.span`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-4);
`;
