import { css, styled } from 'next-yak';

export const FieldBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const FullRow = styled.div`
  grid-column: 1 / -1;
  min-width: 0;
`;

export const FieldLabel = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);

  /* Room for the target of the link, so that it ends above the controls below. */
  @media (pointer: coarse) {
    &:has(button, a) {
      padding-block-end: calc((var(--space-12) - var(--space-1) - 1lh) / 2 - var(--space-2));
    }
  }
`;

export const TableChoices = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-6);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;
`;

export const RollList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const RollRow = styled.div<{ $isDense?: boolean }>`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-2) var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  font-size: var(--font-size-sm);

  ${({ $isDense }) =>
    $isDense &&
    css`
      padding: 0;
      border: 0;
      background: none;
    `}
`;

export const RollText = styled.span`
  color: var(--text);
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

export const RollOutcome = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1-5);
  min-width: 0;
`;

export const EntryList = styled.ul<{ $isCompact?: boolean }>`
  display: flex;
  flex-flow: ${({ $isCompact }) => ($isCompact ? 'row wrap' : 'column')};
  gap: ${({ $isCompact }) => ($isCompact ? 'var(--space-1) var(--space-4)' : 'var(--space-2)')};
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const EntryRow = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;

  @media (pointer: coarse) {
    &:has(> button) {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const EntryName = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const EntryNote = styled.span`
  flex-basis: 100%;
  color: var(--muted);
`;

export const TagRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;

export const EntryGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;
