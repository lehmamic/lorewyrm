import { styled } from 'next-yak';

export const EntryCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const EntryBadges = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1-5);
`;
