import { styled } from 'next-yak';

import { Card, mainArea } from '@lorewyrm/design-system';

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

export const CombatantCards = styled(CombatantItems)`
  gap: var(--space-2);
`;

export const CombatantCard = styled(Card)`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);

  @container ${mainArea.phone} {
    grid-template-columns: minmax(0, 1fr) auto;
  }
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
  flex-wrap: wrap;
  grid-column: 1 / -1;
  align-items: baseline;
  gap: 0 var(--space-2);
  min-width: 0;

  @container ${mainArea.phone} {
    grid-column: 1;
  }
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

  @container ${mainArea.phone} {
    grid-column: 1 / -1;
  }
`;

export const CombatantRemove = styled.div`
  @container ${mainArea.phone} {
    grid-row: 1;
    grid-column: 2;
    align-self: start;
  }
`;

export const CombatantLootArea = styled.div`
  grid-column: 1 / -1;
  min-width: 0;
`;
