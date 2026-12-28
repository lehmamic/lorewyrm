import { styled } from 'next-yak';

import { Accordion, AccordionItem, AccordionTrigger } from '@lorewyrm/design-system';

export const RowList = styled(Accordion)`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const RowCard = styled(AccordionItem)`
  && {
    min-width: 0;
    padding: 0 var(--space-3);
    border: var(--border-width) solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface);
    overflow-wrap: anywhere;
  }
`;

export const RowTrigger = styled(AccordionTrigger)`
  && {
    min-width: 0;
    min-height: calc(var(--space-12) - var(--space-1));
  }
`;

export const RowHead = styled.span`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
`;

export const RowTitle = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const RowNote = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-regular);
`;

export const RowBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;
