import { styled } from 'next-yak';

export const CombatantItems = styled.ul`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const CombatantRoot = styled.li`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3) 0;
  border-bottom: var(--border-width) solid var(--border);
`;

export const CombatantLine = styled.div`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
`;

export const CombatantFacts = styled.div`
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
  min-width: 0;
`;

export const CombatantHeading = styled.div`
  display: flex;
  flex: 1 1 calc(var(--space-12) * 3);
  flex-direction: column;
  min-width: 0;
`;

export const CombatantName = styled.span`
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;

  & a {
    color: var(--text);
  }
`;

export const CombatantKind = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const CombatantControls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const CombatantLoot = styled.div`
  padding-left: var(--space-4);
  border-left: var(--border-width) solid var(--border);
  font-size: var(--font-size-sm);
`;
