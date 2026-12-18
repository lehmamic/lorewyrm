import { css, styled } from 'next-yak';

export const ConditionMonitorRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1-5);
  min-width: 0;
  padding: var(--space-2) var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
`;

export const ConditionMonitorHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-0-5) var(--space-2);
  min-width: 0;
`;

export const ConditionMonitorLabel = styled.span`
  min-width: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  overflow-wrap: break-word;
`;

export const ConditionMonitorValue = styled.span`
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
`;

export const ConditionMonitorBoxes = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
`;

export const ConditionMonitorBox = styled.span<{ $isFilled: boolean }>`
  display: grid;
  flex: none;
  place-items: center;
  width: var(--space-5);
  height: var(--space-5);
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-xs);
  background: var(--surface-2);

  & svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }

  ${({ $isFilled }) =>
    $isFilled &&
    css`
      border-color: var(--danger);
      background: var(--danger-soft);
      color: var(--danger);
    `}
`;
