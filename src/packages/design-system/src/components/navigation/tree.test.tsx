import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Tree, type TreeProps } from './tree';
import type { TreeNode } from './tree-node';

const nodes: TreeNode[] = [
  {
    id: 'coast',
    label: 'Sword Coast',
    children: [
      { id: 'vesper', label: 'Vesperhold' },
      { id: 'brin', label: 'Brinmoor' },
      { id: 'ash', label: 'Ashgate' },
    ],
  },
  { id: 'gods', label: 'Gods', children: [{ id: 'sol', label: 'Sol' }] },
];

function renderTree(props: Partial<TreeProps> = {}) {
  return render(
    <Tree
      nodes={nodes}
      label="Wiki"
      moveAnnouncement={(label, position, count) => `${label} moved to ${position} of ${count}`}
      {...props}
    />,
  );
}

function row(name: string) {
  return screen.getByRole('treeitem', { name }).querySelector<HTMLElement>('[data-tree-row]')!;
}

function stubRect(element: HTMLElement) {
  element.getBoundingClientRect = () => ({
    top: 0,
    height: 20,
    bottom: 20,
    left: 0,
    right: 100,
    width: 100,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
}

function dataTransfer() {
  const data = new Map<string, string>();

  return {
    effectAllowed: 'all',
    dropEffect: 'none',
    setData: (type: string, value: string) => data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
  };
}

function dragAt(type: 'dragOver' | 'drop', element: HTMLElement, transfer: object, clientY: number) {
  const event = createEvent[type](element, { dataTransfer: transfer });
  Object.defineProperty(event, 'clientY', { value: clientY });
  fireEvent(element, event);
}

describe('Tree', () => {
  it('marks the label of a muted node and keeps it usable', async () => {
    const onSelect = vi.fn();
    const { container } = renderTree({ nodes: [{ ...nodes[0]!, isMuted: true }, nodes[1]!], onSelect });

    expect(screen.getByText('Sword Coast')).toHaveAttribute('data-muted', 'true');
    expect(screen.getByText('Vesperhold')).not.toHaveAttribute('data-muted');
    await userEvent.click(screen.getByText('Sword Coast'));
    expect(onSelect).toHaveBeenCalledWith('coast');
    await expectNoAxeViolations(container);
  });

  it('opens a node that gets its first children later and leaves closed ones closed', async () => {
    const leaf: TreeNode = { id: 'late', label: 'Late' };
    const { rerender } = render(<Tree label="Wiki" nodes={[...nodes, leaf]} />);
    await userEvent.click(screen.getByTestId('tree-toggle-coast'));

    rerender(<Tree label="Wiki" nodes={[...nodes, { ...leaf, children: [{ id: 'child', label: 'Child' }] }]} />);

    expect(screen.getByRole('treeitem', { name: 'Child' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'Sword Coast' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders the nodes with their levels', () => {
    renderTree();

    expect(screen.getByRole('tree', { name: 'Wiki' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'Sword Coast' })).toHaveAttribute('aria-level', '1');
    expect(screen.getByRole('treeitem', { name: 'Vesperhold' })).toHaveAttribute('aria-level', '2');
    expect(screen.getByRole('treeitem', { name: 'Sword Coast' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('marks the active node as selected', () => {
    renderTree({ activeId: 'brin' });

    expect(screen.getByRole('treeitem', { name: 'Brinmoor' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('treeitem', { name: 'Brinmoor' })).toHaveAttribute('tabindex', '0');
  });

  it('describes a node with its trailing content and names it by its label alone', () => {
    renderTree({
      nodes: [
        { id: 'vesper', label: 'Vesperhold', trailing: <span>Published</span> },
        { id: 'brin', label: 'Brinmoor', trailing: false },
      ],
    });

    expect(screen.getByRole('treeitem', { name: 'Vesperhold' })).toHaveAccessibleDescription('Published');
    expect(screen.getByRole('treeitem', { name: 'Brinmoor' })).not.toHaveAttribute('aria-describedby');
  });

  it('collapses and expands by clicking the toggle', async () => {
    const user = userEvent.setup();
    renderTree();

    await user.click(screen.getByTestId('tree-toggle-coast'));
    expect(screen.queryByRole('treeitem', { name: 'Vesperhold' })).not.toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'Sword Coast' })).toHaveAttribute('aria-expanded', 'false');

    await user.click(screen.getByTestId('tree-toggle-coast'));
    expect(screen.getByRole('treeitem', { name: 'Vesperhold' })).toBeInTheDocument();
  });

  it('moves the focus and collapses with the arrow keys', async () => {
    const user = userEvent.setup();
    renderTree();

    screen.getByRole('treeitem', { name: 'Sword Coast' }).focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('treeitem', { name: 'Vesperhold' })).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('treeitem', { name: 'Sword Coast' })).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(screen.queryByRole('treeitem', { name: 'Vesperhold' })).not.toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('treeitem', { name: 'Vesperhold' })).toBeInTheDocument();

    await user.keyboard('{End}');
    expect(screen.getByRole('treeitem', { name: 'Sol' })).toHaveFocus();
  });

  it('selects a node with Enter and by click', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    renderTree({ onSelect });

    screen.getByRole('treeitem', { name: 'Gods' }).focus();
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith('gods');

    await user.click(row('Brinmoor'));
    expect(onSelect).toHaveBeenLastCalledWith('brin');
  });

  it('moves a node among its siblings with Alt and the arrow keys', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    renderTree({ onMove });

    screen.getByRole('treeitem', { name: 'Brinmoor' }).focus();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(onMove).toHaveBeenLastCalledWith('brin', 2);
    expect(screen.getByText('Brinmoor moved to 3 of 3')).toBeInTheDocument();

    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(onMove).toHaveBeenLastCalledWith('brin', 0);
    expect(screen.getByRole('treeitem', { name: 'Brinmoor' })).toHaveFocus();
  });

  it('does not move past the edges', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    renderTree({ onMove });

    screen.getByRole('treeitem', { name: 'Vesperhold' }).focus();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    screen.getByRole('treeitem', { name: 'Ashgate' }).focus();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');

    expect(onMove).not.toHaveBeenCalled();
  });

  it('ignores Alt and the arrow keys when it is not sortable', async () => {
    const user = userEvent.setup();
    renderTree();

    screen.getByRole('treeitem', { name: 'Brinmoor' }).focus();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');

    expect(screen.getByRole('treeitem', { name: 'Brinmoor' })).toHaveFocus();
    expect(row('Brinmoor')).not.toHaveAttribute('draggable', 'true');
  });

  it('moves a node by dragging it onto a sibling', () => {
    const onMove = vi.fn();
    renderTree({ onMove });
    const transfer = dataTransfer();
    const target = row('Ashgate');
    stubRect(target);

    fireEvent.dragStart(row('Vesperhold'), { dataTransfer: transfer });
    dragAt('dragOver', target, transfer, 15);
    expect(target).toHaveAttribute('data-drop', 'after');
    dragAt('drop', target, transfer, 15);

    expect(onMove).toHaveBeenCalledWith('vesper', 2);
  });

  it('drops before a sibling in the upper half of its row', () => {
    const onMove = vi.fn();
    renderTree({ onMove });
    const transfer = dataTransfer();
    const target = row('Vesperhold');
    stubRect(target);

    fireEvent.dragStart(row('Ashgate'), { dataTransfer: transfer });
    dragAt('dragOver', target, transfer, 5);
    dragAt('drop', target, transfer, 5);

    expect(onMove).toHaveBeenCalledWith('ash', 0);
  });

  it('ignores a drop on a node that is not a sibling', () => {
    const onMove = vi.fn();
    renderTree({ onMove });
    const transfer = dataTransfer();
    const target = row('Sol');
    stubRect(target);

    fireEvent.dragStart(row('Vesperhold'), { dataTransfer: transfer });
    dragAt('dragOver', target, transfer, 15);
    dragAt('drop', target, transfer, 15);

    expect(target).not.toHaveAttribute('data-drop');
    expect(onMove).not.toHaveBeenCalled();
  });

  it('has no axe violations', async () => {
    const { container } = renderTree({ onMove: vi.fn(), activeId: 'vesper' });

    await expectNoAxeViolations(container);
  });
});
