import { styled } from 'next-yak';

export const LevelRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  width: 100%;
  max-width: calc(var(--space-12) * 8 + var(--space-4));
  min-width: 0;
`;

export const LevelRow = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-2);
`;

export const LevelName = styled.span`
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
  white-space: nowrap;
`;

export const LevelPoints = styled.div<{ $isBelowBar: boolean }>`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: ${({ $isBelowBar }) => ($isBelowBar ? 'center' : 'flex-start')};
  gap: var(--space-1) var(--space-2);
`;
