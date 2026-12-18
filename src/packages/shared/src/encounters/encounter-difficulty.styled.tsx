import { styled } from 'next-yak';

export const DifficultySummary = styled.p`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  font-size: var(--font-size-lg);
  font-variant-numeric: tabular-nums;
  font-weight: var(--font-weight-semibold);
`;

export const DifficultyScale = styled.div`
  position: relative;
  padding: var(--space-1) 0;
`;

export const DifficultyMark = styled.span<{ $position: string }>`
  position: absolute;
  top: 0;
  bottom: 0;
  left: ${({ $position }) => $position};
  width: var(--space-0-5);
  border-radius: var(--radius-full);
  background: var(--text-2);
`;

export const DifficultyThresholds = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-5);
  margin: 0;
  padding: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);
  list-style: none;
`;

export const ThresholdValue = styled.span`
  color: var(--text);
  font-variant-numeric: tabular-nums;
  font-weight: var(--font-weight-medium);
`;
