import { styled } from 'next-yak';

export const OwnedRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background: var(--surface-2);
`;

export const OwnedTitle = styled.p`
  margin: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
`;

export const OwnedNote = styled.p`
  margin: 0;
  color: var(--text-2);
  font-size: var(--font-size-xs);
`;

export const OwnedItems = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;

  @media (pointer: coarse) {
    gap: var(--space-6);
  }
`;

export const OwnedItem = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-1) var(--space-3);
  min-width: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;

  @media (pointer: coarse) {
    row-gap: var(--space-6);
  }
`;

export const OwnedOrigin = styled.span`
  color: var(--text-2);
  font-size: var(--font-size-xs);
`;

export const OwnedDescription = styled.span`
  flex-basis: 100%;
  color: var(--text-2);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-snug);
`;
