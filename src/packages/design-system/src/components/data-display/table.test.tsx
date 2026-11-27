import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from './table';

describe('Table', () => {
  it('renders an accessible table with column headers', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <Table>
        <TableCaption>Monsters</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead numeric>CR</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow interactive onClick={onClick}>
            <TableCell>Goblin</TableCell>
            <TableCell numeric>0.25</TableCell>
          </TableRow>
          <TableRow selected>
            <TableCell>Owlbear</TableCell>
            <TableCell numeric>3</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    expect(screen.getByRole('table', { name: 'Monsters' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'CR' })).toHaveAttribute('scope', 'col');
    expect(screen.getByText('Owlbear').closest('tr')).toHaveAttribute('data-selected', 'true');

    await userEvent.click(screen.getByText('Goblin'));
    expect(onClick).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });
});
