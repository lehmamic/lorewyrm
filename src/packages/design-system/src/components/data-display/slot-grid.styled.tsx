import { css, styled } from 'next-yak';

const cellSize = 'calc(var(--space-16) + var(--space-4))';

export const SlotGridRoot = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--popover-min-width)), 1fr));
  gap: var(--space-3);
  min-width: 0;
`;

export const SlotGridSlot = styled.div<{ $isOverfull: boolean }>`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-2-5) var(--space-3) var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);

  ${({ $isOverfull }) =>
    $isOverfull &&
    css`
      border-color: var(--danger);
    `}
`;

export const SlotGridHeader = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
  min-width: 0;
`;

export const SlotGridLabel = styled.span`
  min-width: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  overflow-wrap: break-word;
`;

export const SlotGridUsage = styled.span<{ $isOverfull: boolean }>`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
  color: ${({ $isOverfull }) => ($isOverfull ? 'var(--danger)' : 'var(--muted)')};
  font-size: var(--font-size-xs);
  font-variant-numeric: tabular-nums;

  & svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;

export const SlotGridCells = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const SlotGridItem = styled.li<{ $size: number }>`
  display: grid;
  flex: ${({ $size }) => $size} 1 calc(${({ $size }) => $size} * ${cellSize});
  place-items: center;
  min-width: 0;
  max-width: 100%;
  min-height: var(--space-10);
  padding: var(--space-1) var(--space-2);
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--surface-3);
  color: var(--text);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  text-align: center;
  overflow-wrap: anywhere;
`;

export const SlotGridEmptyCell = styled.li`
  flex: 1 1 ${cellSize};
  min-width: 0;
  min-height: var(--space-10);
  border: var(--border-width) dashed var(--border-strong);
  border-radius: var(--radius-sm);
`;
