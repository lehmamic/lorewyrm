import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { TooltipProvider } from '../overlays/tooltip';
import { FlowGraph, type FlowGraphProps } from './flow-graph';
import { FlowGraphNodeTone } from './flow-graph-node-tone';

const texts = {
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fitView: 'Show all',
  nodeHint: 'Press Enter to open.',
  edgeHint: 'Press Enter to edit.',
  connectFrom: 'Drag to the next step',
  connectTo: 'Drop here',
};

function renderGraph(props: Partial<FlowGraphProps> = {}) {
  return render(
    <TooltipProvider>
      <FlowGraph
        label="Steps"
        texts={texts}
        nodes={[
          { id: 'road', label: 'The road' },
          { id: 'camp', label: 'The camp' },
          { id: 'harbour', label: 'The harbour', description: 'Other plot', tone: FlowGraphNodeTone.External },
        ]}
        edges={[
          { id: 'one', source: 'road', target: 'camp', label: 'at night', ariaLabel: 'The road to The camp: at night' },
          { id: 'two', source: 'camp', target: 'harbour', ariaLabel: 'The camp to The harbour' },
        ]}
        {...props}
      />
    </TooltipProvider>,
  );
}

describe('FlowGraph', () => {
  it('shows nodes, edges and labels without measuring', async () => {
    const { container } = renderGraph({ onSelectEdge: vi.fn(), onConnect: vi.fn() });

    expect(screen.getByRole('button', { name: 'The road' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'The harbour, Other plot' })).toBeVisible();
    expect(await screen.findByRole('button', { name: 'The road to The camp: at night' })).toBeInTheDocument();
    expect(screen.getByText('at night')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('opens a node by click and by keyboard', async () => {
    const onOpenNode = vi.fn();
    renderGraph({ onOpenNode });

    fireEvent.click(screen.getByRole('button', { name: 'The camp' }));
    screen.getByRole('button', { name: 'The road' }).focus();
    await userEvent.keyboard('{Enter}');

    expect(onOpenNode.mock.calls).toEqual([['camp'], ['road']]);
  });

  it('connects two nodes by clicking their points without opening a node', () => {
    const onConnect = vi.fn();
    const onOpenNode = vi.fn();
    const { container } = renderGraph({ onConnect, onOpenNode });

    fireEvent.click(container.querySelector('[data-id="road"] .react-flow__handle.source')!);
    const target = container.querySelector('[data-id="harbour"] .react-flow__handle.target')!;
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => target });
    fireEvent.click(target);
    Reflect.deleteProperty(document, 'elementFromPoint');

    expect(onConnect.mock.calls).toEqual([['road', 'harbour']]);
    expect(onOpenNode).not.toHaveBeenCalled();
  });

  it('selects an edge by click and by keyboard and clears it with Escape', async () => {
    const onSelectEdge = vi.fn();
    renderGraph({ onSelectEdge });
    const edge = await screen.findByRole('button', { name: 'The road to The camp: at night' });

    fireEvent.click(edge);
    edge.focus();
    await userEvent.keyboard('{Enter}{Escape}');

    expect(onSelectEdge.mock.calls).toEqual([['one'], ['one'], [null]]);
  });

  it('offers connection points only when connecting is possible', () => {
    const { container, unmount } = renderGraph();
    expect(container.querySelectorAll('.react-flow__handle.connectable')).toHaveLength(0);
    unmount();

    const editable = renderGraph({ onConnect: vi.fn() });
    expect(editable.container.querySelectorAll('.react-flow__handle.connectable')).toHaveLength(6);
  });
});
