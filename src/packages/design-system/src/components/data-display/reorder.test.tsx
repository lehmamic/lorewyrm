import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ReorderHandle, ReorderItem, ReorderList } from './reorder';

const names = ['Rope', 'Wick', 'Horn'];
const menuLabels = { top: 'Move to the top', up: 'Move up', down: 'Move down', bottom: 'Move to the bottom' };
const rowHeight = 20;

type ExampleProps = { onMove?: (name: string, toIndex: number) => void; without?: string };

function Example({ onMove, without }: ExampleProps) {
  const [all, setOrder] = useState(names);
  const order = all.filter((name) => name !== without);

  return (
    <ReorderList>
      <ul>
        {order.map((name, position) => (
          <ReorderItem key={name} id={name}>
            <li>
              <ReorderHandle
                id={name}
                label={`Move ${name}`}
                dragLabel={name}
                dragNote="2 pieces"
                position={position}
                count={order.length}
                menuLabels={menuLabels}
                announcement={(place) => `${name} moved to position ${place} of ${order.length}`}
                onMove={(toIndex) => {
                  onMove?.(name, toIndex);
                  setOrder((current) => current.filter((other) => other !== name).toSpliced(toIndex, 0, name));
                }}
              />
              <span>{name}</span>
            </li>
          </ReorderItem>
        ))}
      </ul>
    </ReorderList>
  );
}

const shownOrder = () => screen.getAllByRole('listitem').map((item) => item.textContent);
const handleOf = (name: string) => screen.getByRole('button', { name: `Move ${name}` });

// Why: jsdom has no layout, every item is a row of 20 pixels in the order of the document.
function layOutRows() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const item = this.closest('li');
    const top = item ? [...item.parentElement!.children].indexOf(item) * rowHeight : 0;
    return { top, bottom: top + rowHeight, left: 0, right: 100, height: rowHeight } as DOMRect;
  });
}

const point = (clientY: number) => ({ pointerId: 1, button: 0, clientX: 10, clientY });
const rowOf = (name: string) => handleOf(name).closest('li')!;
const stateOf = (name: string) => rowOf(name).getAttribute('data-reorder-state');
const tag = () => document.querySelector('[data-reorder-tag]');

function press(name: string, to: number) {
  const handle = handleOf(name);
  fireEvent.pointerDown(handle, point(names.indexOf(name) * rowHeight + 10));
  fireEvent.pointerMove(handle, point(to));
  return handle;
}

afterEach(() => vi.restoreAllMocks());

describe('ReorderList', () => {
  it('moves an item with the arrow keys, keeps the focus on its handle and announces the position', async () => {
    const user = userEvent.setup();
    render(<Example />);

    handleOf('Rope').focus();
    await user.keyboard('{ArrowDown}');

    expect(shownOrder()).toEqual(['Wick', 'Rope', 'Horn']);
    expect(handleOf('Rope')).toHaveFocus();
    expect(screen.getByText('Rope moved to position 2 of 3')).toHaveAttribute('aria-live', 'polite');

    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}');

    expect(shownOrder()).toEqual(['Wick', 'Rope', 'Horn']);
    expect(handleOf('Rope')).toHaveFocus();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it.each(['{Enter}', ' '])('opens a menu with %j and keeps the focus on the handle after a move', async (key) => {
    const user = userEvent.setup();
    render(<Example />);

    handleOf('Horn').focus();
    await user.keyboard(key);
    expect(screen.getByRole('menuitem', { name: 'Move down' })).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('menuitem', { name: 'Move to the top' }));

    expect(shownOrder()).toEqual(['Horn', 'Rope', 'Wick']);
    await waitFor(() => expect(handleOf('Horn')).toHaveFocus());
    expect(screen.getByText('Horn moved to position 1 of 3')).toBeInTheDocument();
  });

  it('brings the handle of a moved item back into view', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const user = userEvent.setup();
    render(<Example />);

    handleOf('Rope').focus();
    await user.keyboard('{ArrowDown}');

    expect(scrolled.mock.contexts).toEqual([handleOf('Rope')]);
  });

  it('opens the menu with a click or a tap without moving anything', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<Example onMove={onMove} />);

    await user.click(handleOf('Wick'));

    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(onMove).not.toHaveBeenCalled();

    await user.click(screen.getByRole('menuitem', { name: 'Move to the bottom' }));
    expect(shownOrder()).toEqual(['Rope', 'Horn', 'Wick']);
  });

  it.each([
    ['Rope', 55, ['Wick', 'Horn', 'Rope']],
    ['Rope', 35, ['Wick', 'Rope', 'Horn']],
    ['Horn', 2, ['Horn', 'Rope', 'Wick']],
  ])('drags %s to %i and shows a line there', (name, clientY, order) => {
    layOutRows();
    const { container } = render(<Example />);

    const handle = press(name, clientY);
    expect(container.querySelector('[data-reorder-line]')).toBeInTheDocument();
    fireEvent.pointerUp(handle, point(clientY));
    fireEvent.click(handle);

    expect(shownOrder()).toEqual(order);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(container.querySelector('[data-reorder-line]')).not.toBeInTheDocument();
  });

  it.each([
    ['Escape', (handle: HTMLElement) => fireEvent.keyDown(handle, { key: 'Escape' })],
    ['a cancelled pointer', (handle: HTMLElement) => fireEvent.pointerCancel(handle, point(55))],
  ])('drops a drag on %s', (_, cancel) => {
    layOutRows();
    const onMove = vi.fn();
    const { container } = render(<Example onMove={onMove} />);

    const handle = press('Rope', 55);
    cancel(handle);
    fireEvent.pointerUp(handle, point(55));

    expect(onMove).not.toHaveBeenCalled();
    expect(container.querySelector('[data-reorder-line]')).not.toBeInTheDocument();
  });

  it('ignores the arrow keys during a drag', () => {
    layOutRows();
    const { container } = render(<Example />);

    const handle = press('Rope', 55);
    fireEvent.keyDown(handle, { key: 'ArrowDown' });

    expect(shownOrder()).toEqual(names);
    expect(container.querySelector('[data-reorder-line]')).toBeInTheDocument();
  });

  it('takes the line away when the dragged item disappears', () => {
    layOutRows();
    const { container, rerender } = render(<Example />);

    press('Rope', 55);
    expect(container.querySelector('[data-reorder-line]')).toBeInTheDocument();
    rerender(<Example without="Rope" />);

    expect(container.querySelector('[data-reorder-line]')).not.toBeInTheDocument();
  });

  it('follows only the first finger and leaves Escape to the page after the drag', () => {
    layOutRows();
    const onEscape = vi.fn();
    render(
      <div onKeyDown={onEscape}>
        <Example />
      </div>,
    );

    const handle = press('Rope', 55);
    fireEvent.pointerDown(handle, { ...point(10), pointerId: 2 });
    fireEvent.pointerCancel(handle, { ...point(10), pointerId: 2 });
    fireEvent.pointerUp(handle, point(55));
    expect(shownOrder()).toEqual(['Wick', 'Horn', 'Rope']);

    fireEvent.keyDown(handleOf('Wick'), { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledOnce();
  });

  it('marks the dragged item and lets a tag with its name and note follow the pointer', () => {
    layOutRows();
    render(<Example />);

    const handle = press('Rope', 55);

    expect(stateOf('Rope')).toBe('dragged');
    expect(stateOf('Wick')).toBeNull();
    expect(tag()).toHaveTextContent('Rope2 pieces');
    expect(tag()).toHaveAttribute('aria-hidden', 'true');
    const top = parseFloat((tag() as HTMLElement).style.top);

    fireEvent.pointerMove(handle, point(100));
    expect(parseFloat((tag() as HTMLElement).style.top)).toBeGreaterThan(top);

    fireEvent.keyDown(handle, { key: 'Escape' });
    expect(tag()).not.toBeInTheDocument();
    expect(stateOf('Rope')).toBeNull();
  });

  it('shows no line where the item would stay', () => {
    layOutRows();
    const { container } = render(<Example />);

    press('Rope', 25);

    expect(tag()).toBeInTheDocument();
    expect(container.querySelector('[data-reorder-line]')).not.toBeInTheDocument();
  });

  it.each([
    [
      'a drop',
      () => {
        const handle = press('Rope', 55);
        fireEvent.pointerUp(handle, point(55));
      },
    ],
    ['an arrow key', () => fireEvent.keyDown(handleOf('Rope'), { key: 'ArrowDown' })],
  ])('highlights the new place for a moment after %s', (_, move) => {
    vi.useFakeTimers();
    layOutRows();
    render(<Example />);

    act(move);
    expect(stateOf('Rope')).toBe('landed');
    expect(tag()).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(900);
    });
    fireEvent.keyDown(handleOf('Rope'), { key: 'ArrowUp' });
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(stateOf('Rope')).toBe('landed');

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(stateOf('Rope')).toBeNull();
    vi.useRealTimers();
  });

  it('highlights the new place after a move through the menu', async () => {
    const user = userEvent.setup();
    render(<Example />);

    await user.click(handleOf('Horn'));
    await user.click(screen.getByRole('menuitem', { name: 'Move to the top' }));

    expect(stateOf('Horn')).toBe('landed');
  });

  it('highlights nothing when a drag ends where it began', () => {
    layOutRows();
    render(<Example />);

    const handle = press('Rope', 25);
    fireEvent.pointerUp(handle, point(25));

    expect(stateOf('Rope')).toBeNull();
  });

  it('keeps the row and the focus on the handle while an item is dragged', () => {
    layOutRows();
    render(<Example />);
    const row = rowOf('Rope');

    press('Rope', 55);

    expect(rowOf('Rope')).toBe(row);
    expect(handleOf('Rope')).toHaveFocus();
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
