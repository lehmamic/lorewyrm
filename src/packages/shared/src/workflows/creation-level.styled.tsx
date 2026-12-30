import { styled } from 'next-yak';

export const CreationLevelRow = styled.div`
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  align-items: center;
  gap: var(--space-3);
`;
