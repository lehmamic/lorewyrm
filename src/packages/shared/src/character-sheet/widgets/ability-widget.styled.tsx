import { styled } from 'next-yak';

export const AbilityBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
`;

export const AbilityHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1);
`;

export const AbilityName = styled.p`
  min-width: 0;
  margin: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;
`;

export const AbilityNumbers = styled.div`
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
`;

export const AbilityModifier = styled.span`
  color: var(--text);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-tight);
`;

export const AbilityScore = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
`;

export const AbilityRolls = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: var(--space-2) 0 0;
  border-top: var(--border-width) solid var(--divider);
  list-style: none;
`;

export const AbilityRoll = styled.li`
  display: flex;
  align-items: baseline;
  gap: var(--space-1-5);
  min-width: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);

  & > :first-child[data-level] {
    align-self: center;
  }

  &[data-type='save'] {
    color: var(--text);
    font-weight: var(--font-weight-medium);
  }
`;

export const AbilityRollName = styled.span`
  flex: 1;
  min-width: 0;
  hyphens: auto;
  overflow-wrap: anywhere;
`;
