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
  position: relative;

  &:is([data-unit-place='first'], [data-unit-place='middle']) > * {
    border-bottom: 0;
  }

  /* The fine line between two rows of one unit starts after the sort column. A pseudo element of a row would add a cell. */
  @container (min-width: 721px) {
    &:is([data-unit-place='middle'], [data-unit-place='last']) > :not([data-column='sort']) {
      border-top: var(--border-width) dashed color-mix(in srgb, var(--muted) 35%, transparent);
    }
  }

  /* The bracket at the handle, from below it in the first row to the hook in the last one. */
  &:not([data-unit-place='single']) > [data-column='sort']::before {
    content: '';
    position: absolute;
    bottom: calc(var(--border-width) * -1);
    left: calc(var(--control-height-sm) / 2 - var(--border-width));
    border-left: var(--space-0-5) solid color-mix(in srgb, var(--muted) 45%, var(--surface));
  }

  &[data-unit-place='first'] > [data-column='sort']::before {
    top: calc(50% + var(--control-height-sm) / 2 + var(--space-0-5));
  }

  &[data-unit-place='middle'] > [data-column='sort']::before {
    top: 0;
  }

  &[data-unit-place='last'] > [data-column='sort']::before {
    top: 0;
    bottom: 50%;
    width: var(--space-2);
    border-bottom: var(--space-0-5) solid color-mix(in srgb, var(--muted) 45%, var(--surface));
    border-bottom-left-radius: var(--radius-sm);
  }

  @media (pointer: coarse) {
    &:not([data-unit-place='single']) > [data-column='sort']::before {
      left: calc((var(--space-12) - var(--space-1)) / 2 - var(--border-width));
    }

    &[data-unit-place='first'] > [data-column='sort']::before {
      top: calc(50% + (var(--space-12) - var(--space-1)) / 2);
    }
  }

  @container (max-width: 720px) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-3);
    padding-block: var(--space-2);
    border-bottom: var(--border-width) solid var(--divider);

    &:is([data-unit-place='first'], [data-unit-place='middle']),
    &:last-child {
      border-bottom: 0;
    }

    &:is([data-unit-place='middle'], [data-unit-place='last'])::before {
      content: '';
      position: absolute;
      top: 0;
      right: 0;
      left: 0;
      border-top: var(--border-width) dashed color-mix(in srgb, var(--muted) 35%, transparent);
    }

    &:is([data-unit-place='middle'], [data-unit-place='last']):has([data-column='sort'])::before {
      left: calc(var(--space-12) + var(--space-2));
    }

    /* Every line of the row starts after the sort column, so that the bracket crosses no text. */
    &:has([data-column='sort']) {
      padding-left: calc(var(--space-12) + var(--space-2));

      & > [data-column='sort'] {
        margin-left: calc((var(--space-12) + var(--space-2)) * -1);
      }
    }

    /* Stacked, the handle stands at the top of its row and not in the middle. */
    &[data-unit-place='first'] > [data-column='sort']::before {
      top: calc(var(--space-2) + var(--control-height-sm) + var(--space-0-5));
    }

    &[data-unit-place='last'] > [data-column='sort']::before {
      bottom: auto;
      height: calc(var(--space-2) + var(--control-height-sm) / 2);
    }

    @media (pointer: coarse) {
      &[data-unit-place='first'] > [data-column='sort']::before {
        top: calc(var(--space-2) + var(--space-12) - var(--space-1));
      }

      &[data-unit-place='last'] > [data-column='sort']::before {
        height: calc(var(--space-2) + (var(--space-12) - var(--space-1)) / 2);
      }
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

    &:is([data-column='before'], [data-column='hints']) button:not([data-expandable-toggle]) {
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

    /* Why: empty in the later rows of a unit, it keeps the names aligned. */
    &[data-column='sort'],
    &[data-column='sort']:empty {
      display: block;
      flex: none;
      align-self: flex-start;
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
      min-width: min(6rem, 100%);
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
