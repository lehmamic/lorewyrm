import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow, TableRowAction } from './table';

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
          <TableRow interactive>
            <TableCell>
              <TableRowAction onClick={onClick}>Goblin</TableRowAction>
            </TableCell>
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

    await userEvent.click(screen.getByRole('button', { name: 'Goblin' }));
    expect(onClick).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });

  it('makes the row action reachable by keyboard', async () => {
    const onClick = vi.fn();
    render(
      <Table>
        <TableBody>
          <TableRow interactive>
            <TableCell>
              <TableRowAction onClick={onClick}>Bandit</TableRowAction>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Bandit' })).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('renders a link as row action with asChild', () => {
    render(
      <Table>
        <TableBody>
          <TableRow interactive>
            <TableCell>
              <TableRowAction asChild>
                <a href="/monsters/bandit">Bandit</a>
              </TableRowAction>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    expect(screen.getByRole('link', { name: 'Bandit' })).toHaveAttribute('data-row-action');
  });
});
