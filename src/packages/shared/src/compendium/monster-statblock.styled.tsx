import { styled } from 'next-yak';

export const AbilityList = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(calc(var(--space-16) + var(--space-2)), 1fr));
  gap: var(--space-1-5);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const AbilityItem = styled.li`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-0-5);
  padding: var(--space-2) var(--space-1);
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  font-variant-numeric: tabular-nums;
`;

export const AbilityName = styled.span`
  color: var(--text-2);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
`;

export const AbilityScore = styled.span`
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
`;

export const AbilityDetail = styled.span`
  color: var(--text-2);
  font-size: var(--font-size-xs);
`;
