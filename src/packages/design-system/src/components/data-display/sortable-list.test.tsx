import { createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { SortableList } from './sortable-list';

const names = ['Handbook', 'Almanac', 'Atlas'];

function Example({ onMove }: { onMove?: (id: string, toIndex: number) => void }) {
  const [order, setOrder] = useState(names);

  return (
    <SortableList
      label="Books"
      items={order.map((name) => ({ id: name, label: name, content: <span>{name}</span> }))}
      onMove={(id, toIndex) => {
        onMove?.(id, toIndex);
        setOrder((current) => current.filter((name) => name !== id).toSpliced(toIndex, 0, id));
      }}
      moveUpLabel={(name) => `Move ${name} up`}
      moveDownLabel={(name) => `Move ${name} down`}
      moveAnnouncement={(name, position, count) => `${name} moved to position ${position} of ${count}`}
    />
  );
}

const shownOrder = () =>
  within(screen.getByRole('list', { name: 'Books' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
const rowOf = (name: string) => screen.getByText(name).closest('li')!;
const handleOf = (name: string) => rowOf(name).querySelector('[data-sortable-handle]')!;

function drag(name: string, target: string, clientY: number) {
  const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn() };
  const row = rowOf(target);
  vi.spyOn(row, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 20 } as DOMRect);
  fireEvent.dragStart(handleOf(name), { dataTransfer });
  for (const type of ['dragOver', 'drop'] as const) {
    const event = createEvent[type](row, { dataTransfer });
    Object.defineProperty(event, 'clientY', { value: clientY });
    fireEvent(row, event);
  }
}

describe('SortableList', () => {
  it('moves a row with the keyboard, keeps the focus on it and announces the position', async () => {
    const user = userEvent.setup();
    render(<Example />);

    const moveDown = screen.getByRole('button', { name: 'Move Handbook down' });
    moveDown.focus();
    await user.keyboard('{Enter}');

    expect(shownOrder()).toEqual(['Almanac', 'Handbook', 'Atlas']);
    expect(moveDown).toHaveFocus();
    expect(screen.getByText('Handbook moved to position 2 of 3')).toHaveAttribute('aria-live', 'polite');
  });

  it('focuses the other button when the row reaches the end', async () => {
    const user = userEvent.setup();
    render(<Example />);

    await user.click(screen.getByRole('button', { name: 'Move Almanac up' }));

    expect(shownOrder()).toEqual(['Almanac', 'Handbook', 'Atlas']);
    expect(screen.getByRole('button', { name: 'Move Almanac up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Almanac down' })).toHaveFocus();
  });

  it.each([
    ['Handbook', 'Atlas', 15, 2, ['Almanac', 'Atlas', 'Handbook']],
    ['Handbook', 'Atlas', 5, 1, ['Almanac', 'Handbook', 'Atlas']],
    ['Atlas', 'Handbook', 5, 0, ['Atlas', 'Handbook', 'Almanac']],
  ])('moves %s by dragging it onto %s at %i', (name, target, clientY, toIndex, order) => {
    const onMove = vi.fn();
    render(<Example onMove={onMove} />);

    drag(name, target, clientY);

    expect(onMove).toHaveBeenCalledExactlyOnceWith(name, toIndex);
    expect(shownOrder()).toEqual(order);
  });

  it('changes nothing when a row is dropped where it was', () => {
    const onMove = vi.fn();
    render(<Example onMove={onMove} />);

    drag('Handbook', 'Almanac', 5);

    expect(onMove).not.toHaveBeenCalled();
    expect(rowOf('Handbook')).toHaveAttribute('data-dragging', 'false');
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
