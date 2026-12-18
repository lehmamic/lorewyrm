import { styled } from 'next-yak';

export const RollSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
`;

export const RollList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const RollRow = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
`;

export const RollLabel = styled.span`
  min-width: 0;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
`;

export const RollExpressions = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
`;

export const RollTotal = styled.strong`
  font-size: var(--font-size-lg);
  font-variant-numeric: tabular-nums;
`;
