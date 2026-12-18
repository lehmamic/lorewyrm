import { styled } from 'next-yak';

export const ScoreGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--space-12) * 3)), 1fr));
  gap: var(--space-3);
`;

export const ScoreCell = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1-5);
  min-width: 0;
`;
