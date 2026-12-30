import { styled } from 'next-yak';

import { Table, TableCell, TableHeader, TableRow } from '@lorewyrm/design-system';

export const AttackTableArea = styled.div<{ $tracks?: string; $width?: string }>`
  min-width: 0;
  container-type: inline-size;

  --hit-and-gaps: calc(9rem + 4 * var(--space-4));
  --shared-width: calc(100cqw - var(--hit-and-gaps));
  --entry-tracks: ${({ $tracks }) => $tracks};
  --entry-width: ${({ $width }) => $width};
`;

export const AttackTableRoot = styled(Table)`
  & table {
    width: fit-content;
    max-width: 100%;
  }

  & :is(th, td) {
    padding-inline: 0 var(--space-4);
  }

  & :is(th, td):last-child {
    padding-right: 0;
  }

  & tbody tr:not(:last-child) td {
    padding-bottom: var(--space-1-5);
    border-bottom: 0;
  }

  & tbody tr:not(:first-child) :is(th, td) {
    padding-top: 0;
  }

  & tbody:not(:last-child) tr:last-child td {
    border-bottom: var(--border-width) solid var(--divider);
  }

  @container (width > 740px) {
    & table {
      display: grid;
      grid-template-columns:
        var(--shrinking-track) var(--time-track,) var(--range-track,) var(--hit-track,)
        var(--damage-track,) var(--properties-track,);

      --shrinking-track: minmax(min-content, max-content);
    }

    & table:has([data-column='time']) {
      --time-track: var(--shrinking-track);
    }

    & table:has([data-column='range']) {
      --range-track: var(--shrinking-track);
    }

    & table:has([data-column='hit']) {
      --hit-track: var(--shrinking-track);
    }

    & table:has([data-column='damage']) {
      --damage-track: var(--shrinking-track);
    }

    & table:has([data-column='properties']) {
      --properties-track: minmax(min-content, 1fr);
    }

    & table:has(tbody[data-entry]) {
      grid-template-columns: var(--entry-tracks);
      width: min(100%, var(--entry-width));
    }

    & tbody[data-entry] {
      --damage-part-wrap: wrap;
    }

    & tbody[data-entry] [data-column]:not([data-column='details']) > div {
      width: auto;
      min-width: 0;
      max-width: 100%;
    }

    & :is(thead, tbody, tr) {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
    }

    & :is(th, td) {
      align-content: center;
    }

    & [data-column='details'] {
      grid-column: 1 / -1;
    }
  }

  @container (max-width: 740px) {
    & table {
      display: block;
      width: 100%;
    }

    & tbody {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-1) var(--space-3);
      padding-block: var(--space-2);
    }

    @media (pointer: coarse) {
      & tbody:first-of-type {
        padding-top: var(--space-3);
      }
    }

    & tbody:not(:last-child) {
      border-bottom: var(--border-width) solid var(--divider);
    }

    & tbody:not(:last-child) tr:last-child td {
      border-bottom: 0;
    }

    & tbody[data-entry]::after {
      content: '';
      order: 3;
      flex-basis: 100%;
    }

    & tbody[data-entry] tr[data-action] > [data-column='name'] {
      flex: 1 1 calc(var(--space-12) * 3);
    }

    & tbody[data-entry] [data-column='time'] {
      max-width: 50%;
    }

    & tbody[data-entry] :is([data-column='range'], [data-column='properties']) {
      order: 4;
    }

    & tbody[data-entry] [data-column='properties'] {
      flex: 1 1 calc(var(--space-12) * 3);
    }

    & tbody[data-entry] [data-column='damage'] {
      flex-basis: min-content;
    }

    & tbody[data-entry] tr[data-details] {
      order: 5;
    }
  }
`;

export const AttackTableHead = styled(TableHeader)`
  @container (max-width: 740px) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

export const AttackRow = styled(TableRow)`
  @container (max-width: 740px) {
    display: flex;
    flex: 1 0 100%;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
    order: 2;
    min-width: 0;

    &[data-details] {
      order: 4;
    }

    &[data-action] {
      display: contents;
    }

    &[data-action]::before {
      content: '';
      order: 1;
      flex-basis: 100%;

      @media (pointer: coarse) {
        height: var(--space-1);
      }
    }

    &:not([data-action], [data-details]) > [data-column='name'] {
      display: flex;
      align-items: center;
      align-self: flex-start;
      min-height: var(--control-height-sm);
      padding-bottom: 0;

      @media (pointer: coarse) {
        min-height: calc(var(--space-12) - var(--space-1));
      }
    }
  }
`;

export const AttackCell = styled(TableCell)`
  @container (max-width: 740px) {
    flex: 0 1 auto;
    min-width: 0;
    border: 0;
    overflow-wrap: anywhere;

    && {
      padding: 0;
    }

    &:empty {
      display: none;
    }

    &[data-column='hit'],
    &[data-column='damage'] {
      align-self: flex-start;
      order: 2;
    }

    &[data-column='damage'] {
      flex: 1 1 calc(var(--space-12) * 3);
    }

    &[data-column='properties'] {
      order: 3;
    }

    &[data-column='properties'],
    &[data-column='details'] {
      flex-basis: 100%;
    }
  }
`;

export const AttackName = styled.div`
  width: max-content;
  max-width: min(18rem, 0.3 * var(--shared-width));
  color: var(--text);
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;

  @container (max-width: 740px) {
    width: auto;
    max-width: 100%;
  }
`;

export const AttackRange = styled.div`
  width: max-content;
  max-width: calc(0.12 * var(--shared-width));
  overflow-wrap: anywhere;

  @container (max-width: 740px) {
    width: auto;
    max-width: 100%;
    color: var(--muted);
  }
`;

export const AttackTime = styled.div`
  width: max-content;
  max-width: calc(0.12 * var(--shared-width));
  overflow-wrap: anywhere;

  @container (max-width: 740px) {
    width: auto;
    max-width: 100%;
    color: var(--muted);
  }
`;

export const AttackOrigin = styled.div`
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-regular);
`;

export const AttackProperties = styled.div`
  min-width: min(10rem, 0.24 * var(--shared-width));
  color: var(--muted);

  @container (max-width: 740px) {
    min-width: 0;
  }
`;

export const EntryUses = styled.div`
  width: fit-content;
  max-width: 100%;
`;

export const AttackDetails = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: var(--details-width);
  min-width: 100%;
  margin-right: calc(-1 * var(--details-width));
  padding-bottom: var(--space-1);

  --details-width: min(100cqw, 30rem);
`;
