import { css, styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const FightRoot = styled.div`
  --shell-height: var(--layout-shell-top-height);

  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const FightPicker = styled.div`
  max-width: var(--dialog-width-sm);
`;

export const FightBar = styled.div`
  position: sticky;
  z-index: var(--z-raised);
  top: var(--shell-height);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3) var(--space-5);
  padding: var(--space-3) 0;
  border-bottom: var(--border-width) solid var(--border);
  background: var(--bg);
`;

export const FightStatus = styled.p`
  margin: 0;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
`;

export const FightActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
`;

export const GroupList = styled.ol`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const GroupRoot = styled.li<{ $isActive: boolean }>`
  display: grid;
  grid-template-columns: calc(var(--space-12) * 2.75) minmax(0, 1fr);
  gap: var(--space-3) var(--space-5);
  padding: var(--space-4);
  border: var(--border-width) solid var(--border);
  border-left-width: var(--space-1);
  border-radius: var(--radius-lg);
  background: var(--surface);
  scroll-margin: calc(var(--shell-height) + var(--space-12) * 2) 0 var(--space-5);

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  ${({ $isActive }) =>
    $isActive &&
    css`
      border-color: var(--accent);
      background: var(--accent-soft);
    `}

  @container ${mainArea.phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const GroupTurn = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);

  @container ${mainArea.phone} {
    flex-flow: row wrap;
    align-items: center;
  }
`;

export const GroupFighters = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const FighterRoot = styled.li`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  scroll-margin: calc(var(--shell-height) + var(--space-12) * 2) 0 var(--space-5);

  &:focus-visible {
    border-radius: var(--radius-xs);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  & + & {
    padding-top: var(--space-4);
    border-top: var(--border-width) solid var(--border);
  }
`;

export const FighterHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const FighterName = styled.span<{ $isMuted: boolean }>`
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;

  & a {
    color: inherit;
  }

  ${({ $isMuted }) =>
    $isMuted &&
    css`
      color: var(--muted);
    `}
`;

export const FighterSpacer = styled.span`
  flex: 1;
`;

export const FighterDetails = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  align-items: start;
  gap: var(--space-3) var(--space-5);

  @container ${mainArea.belowLaptop} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const VitalsRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const TextVitals = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-2);
`;

export const VitalsActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const MaximumForm = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const AmountField = styled.div`
  width: calc(var(--space-12) * 2.5);
`;

export const FighterConditions = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;
