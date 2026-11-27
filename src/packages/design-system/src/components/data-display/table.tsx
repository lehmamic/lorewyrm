import type { ButtonHTMLAttributes, HTMLAttributes, Ref, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import {
  StyledTable,
  StyledTableCell,
  StyledTableHead,
  StyledTableRow,
  StyledTableRowAction,
  StyledTableRowActionSlot,
  TableContainer,
} from './table.styled';

export { TableBody, TableCaption, TableFooter, TableHeader } from './table.styled';

export type TableProps = HTMLAttributes<HTMLTableElement> & {
  ref?: Ref<HTMLTableElement>;
};

export function Table({ className, ...props }: TableProps) {
  return (
    <TableContainer className={className}>
      <StyledTable {...props} />
    </TableContainer>
  );
}

export type TableRowProps = HTMLAttributes<HTMLTableRowElement> & {
  interactive?: boolean;
  selected?: boolean;
  ref?: Ref<HTMLTableRowElement>;
};

export function TableRow({ interactive, selected, ...props }: TableRowProps) {
  return (
    <StyledTableRow
      $interactive={interactive}
      $selected={selected}
      data-selected={selected || undefined}
      {...props}
    />
  );
}

export type TableHeadProps = ThHTMLAttributes<HTMLTableCellElement> & {
  numeric?: boolean;
  ref?: Ref<HTMLTableCellElement>;
};

export function TableHead({ numeric, scope = 'col', ...props }: TableHeadProps) {
  return <StyledTableHead $numeric={numeric} scope={scope} {...props} />;
}

export type TableCellProps = TdHTMLAttributes<HTMLTableCellElement> & {
  numeric?: boolean;
  ref?: Ref<HTMLTableCellElement>;
};

export function TableCell({ numeric, ...props }: TableCellProps) {
  return <StyledTableCell $numeric={numeric} {...props} />;
}

export type TableRowActionProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

export function TableRowAction({ asChild, type = 'button', ...props }: TableRowActionProps) {
  if (asChild) {
    return <StyledTableRowActionSlot data-row-action="" {...props} />;
  }

  return <StyledTableRowAction data-row-action="" type={type} {...props} />;
}
