import { styled } from 'next-yak';

import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@lorewyrm/design-system';

export const EntryNameCell = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-2);
  max-width: 100%;
`;

export const EntryNameLink = styled.span`
  min-width: 0;

  & a {
    border-radius: var(--radius-xs);
    color: var(--text);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;
  }

  & a:hover {
    color: var(--accent-text);
    text-decoration: underline;
    text-underline-offset: var(--underline-offset);
  }

  & a:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;

export const EntryTypeName = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1-5);

  & svg {
    flex-shrink: 0;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

// Why: in a narrow area the rows stack, else the short text wraps after every word.
export const EntryTableArea = styled.div`
  min-width: 0;
  container-type: inline-size;
`;

export const EntryTableHead = styled(TableHeader)`
  @container (max-width: 480px) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

export const EntryTableBody = styled(TableBody)`
  @container (max-width: 480px) {
    display: block;
  }
`;

export const EntryTableRow = styled(TableRow)`
  @container (max-width: 480px) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--space-2);
    border-bottom: var(--border-width) solid var(--divider);

    &::after {
      content: '';
      order: 2;
      flex-basis: 100%;
    }
  }
`;

export const EntryTableCell = styled(TableCell)`
  @container (max-width: 480px) {
    && {
      padding-inline: 0;
      border: 0;
    }

    &&:empty {
      padding-block: 0;
    }

    &[data-column='name'] {
      flex: 1 1 0;
      min-width: 0;
    }

    &[data-column='peek'] {
      order: 1;
    }

    &[data-column='type'],
    &[data-column='main'],
    &[data-column='details'] {
      order: 3;

      && {
        padding-top: 0;
      }

      color: var(--muted);
      font-size: var(--font-size-xs);
    }
  }
`;

export const EntryShortText = styled.p`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  max-width: calc(var(--space-12) * 8);
  margin: var(--space-0-5) 0 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;
`;

export const EntrySectionRow = styled(TableRow)`
  @container (max-width: 480px) {
    display: block;
  }
`;

export const EntrySectionHead = styled(TableHead)`
  && {
    padding-top: var(--space-4);
    color: var(--text);
    font-size: var(--font-size-sm);
  }

  @container (max-width: 480px) {
    && {
      display: block;
      padding-inline: 0;
    }
  }
`;
