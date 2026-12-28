import { css, styled } from 'next-yak';

import { NumberInput, Table, TableCell, TableRow } from '@lorewyrm/design-system';

// Below this width the columns of the table no longer fit beside each other.
const stacked = '(max-width: 640px)';

const touchTarget = css`
  min-width: calc(var(--space-12) - var(--space-1));
  min-height: calc(var(--space-12) - var(--space-1));
`;

export const ShopRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  container-type: inline-size;

  & :is(button, input) {
    scroll-margin-top: calc(var(--layout-shell-top-height, 0px) + var(--space-16));
  }
`;

export const ShopHeader = styled.div`
  position: sticky;
  top: var(--layout-shell-top-height, 0px);
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-3);
  border-bottom: var(--border-width) solid var(--border);
  background: var(--surface);
`;

export const ShopToggle = styled.button`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-3);
  padding: var(--space-3) 0;
  border: 0;
  background: none;
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
    color: var(--muted);
    transform: rotate(-90deg);
  }

  &[aria-expanded='true'] > svg {
    transform: none;
  }

  @media (pointer: coarse) {
    ${touchTarget};
  }
`;

export const ShopMoney = styled.span<{ $isShort: boolean }>`
  margin-left: auto;
  padding-block: var(--space-1);
  color: ${({ $isShort }) => ($isShort ? 'var(--danger)' : 'var(--text-2)')};
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
`;

export const ShopBody = styled.div`
  min-width: 0;

  &[hidden] {
    display: none;
  }
`;

export const ShopCatalogueRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const ShopTableRoot = styled(Table)`
  & :is(th, td) {
    padding-inline: 0 var(--space-3);
  }

  & :is(th, td):last-child {
    padding-right: 0;
  }

  @container ${stacked} {
    & table,
    & tbody {
      display: block;
    }

    & thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
`;

export const ShopGroup = styled(TableRow)`
  & th {
    padding-block: var(--space-3) var(--space-1);
    border-bottom: var(--border-width) solid var(--divider);
    color: var(--text);
    font-weight: var(--font-weight-semibold);
    text-align: left;
  }

  @container ${stacked} {
    display: block;

    & th {
      display: block;
    }
  }
`;

export const ShopRow = styled(TableRow)`
  @container ${stacked} {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'name price'
      'value quantity';
    align-items: center;
    gap: var(--space-1) var(--space-3);
    padding-block: var(--space-2);
    border-bottom: var(--border-width) solid var(--divider);
  }
`;

export const ShopCell = styled(TableCell)`
  overflow-wrap: anywhere;

  &[data-column='name'] {
    color: var(--text);
    font-weight: var(--font-weight-medium);
  }

  &[data-column='price'] {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  &[data-column='quantity'] {
    width: 1%;
  }

  @media (pointer: coarse) {
    & button {
      ${touchTarget};
    }
  }

  @container ${stacked} {
    min-width: 0;
    border: 0;

    && {
      padding: 0;
    }

    &[data-column='name'] {
      grid-area: name;
    }

    &[data-column='price'] {
      grid-area: price;
      justify-self: end;
    }

    &[data-column='primary'] {
      grid-area: value;
      color: var(--muted);
    }

    &[data-column='fact'] {
      display: none;
    }

    &[data-column='quantity'] {
      grid-area: quantity;
      justify-self: end;
      width: auto;
    }
  }
`;

// Stands for the column header where the rows are stacked.
export const ShopCellLabel = styled.span`
  display: none;

  @container ${stacked} {
    display: inline;
  }
`;

export const ShopBadges = styled.span`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
  margin-top: var(--space-1);
`;

export const QuantityRoot = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-1);
`;

export const QuantityInput = styled(NumberInput)`
  & input {
    width: 5ch;
    flex-basis: 5ch;
  }

  @media (pointer: coarse) {
    & button {
      ${touchTarget};
    }
  }
`;

export const QuantityReason = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
  text-align: right;
  white-space: nowrap;
`;

export const PurchaseRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const PurchaseEntries = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const PurchaseItem = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-3);
  padding-block: var(--space-2);
  border-bottom: var(--border-width) solid var(--divider);
  font-size: var(--font-size-sm);
`;

export const PurchaseName = styled.span`
  display: flex;
  flex: 1 1 10rem;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const PurchaseActions = styled.span`
  display: flex;
  gap: var(--space-2);

  @media (pointer: coarse) {
    & button {
      ${touchTarget};
    }
  }
`;
