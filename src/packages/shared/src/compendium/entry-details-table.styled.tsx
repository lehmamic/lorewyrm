import { styled } from 'next-yak';

import { Table, TableCell, TableHeader, TableRow } from '@lorewyrm/design-system';

export const DetailsArea = styled.div`
  min-width: 0;
  container-type: inline-size;
`;

export const DetailsTableRoot = styled(Table)`
  & table {
    table-layout: fixed;
  }

  & :is(th, td) {
    padding-inline: 0 var(--space-3);
  }

  & :is(th, td):last-child {
    padding-right: 0;
  }

  & th[data-column='sort'] {
    width: calc(var(--space-12) + var(--space-2));
  }

  & th[data-column='before'] {
    width: calc(var(--space-12) + var(--space-4));
  }

  & th[data-column='weight'],
  & th[data-column='price'] {
    width: calc(var(--space-12) * 1.75);
  }

  & th[data-column='quantity'] {
    width: calc(var(--space-12) * 3);
  }

  & th[data-column='hints'] {
    width: 24%;
  }

  & th[data-column='actions'] {
    width: var(--space-12);
  }

  @container (max-width: 720px) {
    & table,
    & tbody {
      display: block;
    }
  }
`;

export const DetailsHead = styled(TableHeader)`
  @container (max-width: 720px) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

export const DetailsRow = styled(TableRow)`
  @container (max-width: 720px) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-3);
    padding-block: var(--space-2);
    border-bottom: var(--border-width) solid var(--divider);

    &:last-child {
      border-bottom: 0;
    }

    &:not([data-plain])::after {
      content: '';
      order: 2;
      flex-basis: 100%;
    }
  }
`;

export const DetailsCell = styled(TableCell)`
  overflow-wrap: anywhere;

  &[data-column='name'] {
    color: var(--text);
    font-weight: var(--font-weight-medium);
  }

  @media (pointer: coarse) {
    & button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }

    &[data-column='before'] label {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }

    &:is([data-column='before'], [data-column='hints']) button {
      min-width: 0;
      min-height: 0;
    }
  }

  @container (max-width: 720px) {
    flex: 0 1 auto;
    min-width: 0;
    padding: 0;
    border: 0;

    && {
      padding: 0;
    }

    &:empty {
      display: none;
    }

    &[data-column='sort'] {
      display: block;
      flex: none;
      order: 0;
      width: calc(var(--space-12) - var(--space-1));
    }

    &[data-column='before'] {
      display: block;
      flex: none;
      order: 0;
      width: calc(var(--space-12) - var(--space-1));
    }

    &[data-column='name'] {
      flex: 1 1 0;
      order: 0;
      min-width: min(8rem, 100%);
    }

    &[data-column='actions'] {
      order: 1;
      margin-left: auto;
    }

    &[data-column='weight'],
    &[data-column='quantity'],
    &[data-column='price'] {
      order: 3;
    }

    &[data-column='quantity'] {
      display: flex;
      align-items: center;
    }

    &[data-column='quantity']:empty {
      display: none;
    }

    &[data-column='hints'] {
      order: 4;
      flex-basis: 100%;
    }
  }
`;

export const DetailsKind = styled.div`
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-regular);
`;

export const DetailsHint = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);

  &:not(:last-child)::after {
    content: ' · ';
  }
`;

export const DetailsMarks = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-1);
  max-width: 100%;
  margin-right: var(--space-1-5);
`;

export const DetailsLabel = styled.span`
  display: none;

  @container (max-width: 720px) {
    display: inline;
    margin-right: var(--space-1);
    color: var(--muted);
    font-size: var(--font-size-xs);
  }
`;
