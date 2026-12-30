import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { FilteredGroups, type FilteredGroupsProps } from './filtered-groups';

const groups = [
  { id: 'sea', label: 'At sea', content: <p>Sail</p> },
  { id: 'land', label: 'On land', content: <p>March</p> },
  { id: 'rest', label: 'Without a filter', content: <p>Wait</p>, hasNoFilter: true },
];

function renderGroups(props: Partial<FilteredGroupsProps> = {}) {
  const onValueChange = vi.fn();
  const view = render(
    <FilteredGroups
      groups={groups}
      value={null}
      onValueChange={onValueChange}
      allLabel="All"
      filterLabel="Filter"
      headingLevel={3}
      {...props}
    />,
  );
  return { ...view, onValueChange };
}

const headings = () => screen.getAllByRole('heading', { level: 3 }).map(({ textContent }) => textContent);

describe('FilteredGroups', () => {
  it('shows every group under All and offers a filter for each one with one', async () => {
    const { container, onValueChange } = renderGroups();

    expect(headings()).toEqual(['At sea', 'On land', 'Without a filter']);
    expect(screen.getAllByRole('radio').map(({ textContent }) => textContent)).toEqual(['All', 'At sea', 'On land']);
    await expectNoAxeViolations(container);

    await userEvent.click(screen.getByRole('radio', { name: 'On land' }));
    expect(onValueChange).toHaveBeenCalledWith('land');
  });

  it('shows only the chosen group and goes back to all', async () => {
    const { onValueChange } = renderGroups({ value: 'land' });

    expect(headings()).toEqual(['On land']);
    await userEvent.click(screen.getByRole('radio', { name: 'All' }));
    expect(onValueChange).toHaveBeenCalledWith(null);
  });

  it('shows the action of a group beside its heading', async () => {
    const { container } = renderGroups({
      groups: [{ ...groups[0]!, action: <button type="button">Change sailing</button> }, groups[1]!],
    });

    expect(screen.getByRole('heading', { name: 'At sea' }).parentElement).toContainElement(
      screen.getByRole('button', { name: 'Change sailing' }),
    );
    await expectNoAxeViolations(container);
  });

  it('shows the given heading in place of the name, the chip keeps the name', async () => {
    const { container } = renderGroups({
      groups: [{ ...groups[0]!, heading: <a href="#rule">At sea</a> }, groups[1]!],
    });

    expect(screen.getByRole('heading', { name: 'At sea' })).toContainElement(
      screen.getByRole('link', { name: 'At sea' }),
    );
    expect(screen.getByRole('radio', { name: 'At sea' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('takes an unknown value as all and needs two groups for a filter', () => {
    renderGroups({ value: 'air', groups: groups.slice(0, 1) });

    expect(headings()).toEqual(['At sea']);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('shows the aside of a group beside its heading and keeps the action with the heading', async () => {
    const { container } = renderGroups({
      groups: [{ ...groups[0]!, action: <button type="button">Change sailing</button>, aside: <p>2 sails left</p> }],
    });

    const section = screen.getByRole('region', { name: 'At sea' });
    expect(section).toHaveTextContent('2 sails left');
    expect(screen.getByRole('heading', { name: 'At sea' }).parentElement).toContainElement(
      screen.getByRole('button', { name: 'Change sailing' }),
    );
    await expectNoAxeViolations(container);
  });

  const tides = {
    id: 'tides',
    label: 'With the tide',
    groups: [{ id: 'sea', label: 'At sea', content: <p>Wait for high water</p> }],
  };

  it('offers further filters after those of the groups and shows their own groups', async () => {
    const { onValueChange } = renderGroups({ filters: [tides] });

    expect(screen.getAllByRole('radio').map(({ textContent }) => textContent)).toEqual([
      'All',
      'At sea',
      'On land',
      'With the tide',
    ]);
    await userEvent.click(screen.getByRole('radio', { name: 'With the tide' }));
    expect(onValueChange).toHaveBeenCalledWith('tides');
  });

  it('shows only the groups of the chosen further filter', () => {
    renderGroups({ filters: [tides], value: 'tides' });

    expect(headings()).toEqual(['At sea']);
    expect(screen.getByText('Wait for high water')).toBeInTheDocument();
    expect(screen.queryByText('Sail')).not.toBeInTheDocument();
  });

  it('counts groups and further filters together before it shows chips', () => {
    renderGroups({ groups: groups.slice(0, 1), filters: [tides] });

    expect(screen.getAllByRole('radio').map(({ textContent }) => textContent)).toEqual([
      'All',
      'At sea',
      'With the tide',
    ]);
  });

  it('takes the only further filter and an unknown value as all', () => {
    renderGroups({ groups: groups.slice(2), filters: [tides], value: 'tides' });

    expect(headings()).toEqual(['Without a filter']);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });
});
