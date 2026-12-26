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
  flex-wrap: wrap;
  align-items: center;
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

  @media (pointer: coarse) {
    gap: var(--space-2);
  }
`;

export const AbilityRoll = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-0-5) var(--space-1-5);
  min-width: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);
  overflow-wrap: break-word;

  &[data-type='save'] {
    color: var(--text);
    font-weight: var(--font-weight-medium);
  }

  &[data-dense] {
    flex-wrap: nowrap;
    hyphens: auto;
    overflow-wrap: anywhere;
  }
`;

export const AbilityRollStart = styled.span`
  display: flex;
  flex: 1 1 min-content;
  align-items: center;
  gap: var(--space-1-5);
  min-width: 0;
`;

export const AbilityRollName = styled.span`
  min-width: 0;
`;

export const AbilityRollEnd = styled.span`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-1-5);
  max-width: 100%;
  margin-inline-start: auto;

  @media (pointer: fine) {
    gap: var(--space-1);
  }
`;
