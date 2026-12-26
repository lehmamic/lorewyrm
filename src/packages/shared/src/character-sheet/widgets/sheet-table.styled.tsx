import { styled } from 'next-yak';

import { Table, TableCell, TableHeader, TableRow } from '@lorewyrm/design-system';

export const StackedTable = styled(Table)`
  @container (max-width: 560px) {
    & table,
    & tbody {
      display: block;
    }
  }
`;

export const StackedHeader = styled(TableHeader)`
  @container (max-width: 560px) {
    display: none;
  }
`;

export const StackedRow = styled(TableRow)`
  @container (max-width: 560px) {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-0-5) var(--space-4);
    padding-block: var(--space-2);
    border-bottom: var(--border-width) solid var(--divider);

    &:last-child {
      border-bottom: 0;
    }

    @media (pointer: coarse) {
      padding-block: var(--space-3);
    }
  }
`;

export const StackedCell = styled(TableCell)`
  overflow-wrap: anywhere;

  &[role='rowheader'] {
    color: var(--text);
    font-weight: var(--font-weight-medium);
  }

  @container (max-width: 560px) {
    flex: 0 1 auto;
    min-width: 0;
    padding: 0;
    border: 0;

    &[role='rowheader'] {
      flex-basis: 100%;
    }

    &:empty {
      display: none;
    }
  }
`;

export const StackedLabel = styled.span`
  display: none;

  @container (max-width: 560px) {
    display: inline;
    margin-right: var(--space-1);
    color: var(--muted);
    font-size: var(--font-size-xs);
  }
`;
