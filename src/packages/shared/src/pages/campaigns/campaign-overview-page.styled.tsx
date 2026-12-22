import { styled } from 'next-yak';

export const OverviewGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 7)), 1fr));
  gap: var(--space-4);
  align-items: start;
`;
