import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { SlotGrid, type SlotGridSlotData } from './slot-grid';

const paws: SlotGridSlotData = {
  id: 'paws',
  label: 'Paws',
  size: 2,
  usageLabel: '1 of 2',
  items: [{ id: 'torch', name: 'Torch', size: 1 }],
};

function cells(container: HTMLElement) {
  return container.querySelectorAll('li').length;
}

describe('SlotGrid', () => {
  it('lists the items of each slot and shows the free cells', async () => {
    const { container } = render(<SlotGrid label="Inventory" slots={[paws]} />);

    expect(screen.getByRole('group', { name: 'Inventory' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Paws' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    expect(cells(container)).toBe(2);
    await expectNoAxeViolations(container);
  });

  it('shows a full slot without free cells', () => {
    const { container } = render(
      <SlotGrid label="Inventory" slots={[{ ...paws, items: [{ id: 'axe', name: 'Axe', size: 2 }] }]} />,
    );

    expect(cells(container)).toBe(1);
    expect(container.querySelector('[data-overfull]')).toBeNull();
  });

  it('marks an overfull slot with an icon, not only with a color', () => {
    const items = ['a', 'b', 'c'].map((id) => ({ id, name: id, size: 1 }));
    const { container } = render(<SlotGrid label="Inventory" slots={[{ ...paws, items }]} />);

    expect(container.querySelector('[data-overfull] svg')).not.toBeNull();
    expect(cells(container)).toBe(3);
  });
});
