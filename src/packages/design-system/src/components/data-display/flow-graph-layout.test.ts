import { describe, expect, it } from 'vitest';

import { flowGraphNodeHeight, flowGraphNodeWidth, type FlowGraphPoint, layoutFlowGraph } from './flow-graph-layout';

type Box = FlowGraphPoint & { width: number; height: number };

const edge = (source: string, target: string, label?: string) => ({
  id: `${source}>${target}`,
  source,
  target,
  label,
});

function boxesOf(graph: ReturnType<typeof layoutFlowGraph>): Box[] {
  const nodes = [...graph.nodes.values()].map((position) => ({
    ...position,
    width: flowGraphNodeWidth,
    height: flowGraphNodeHeight,
  }));
  const labels = [...graph.edges.values()].flatMap(({ label }) =>
    label ? [{ ...label, x: label.x - label.width / 2, y: label.y - label.height / 2 }] : [],
  );
  return [...nodes, ...labels];
}

const overlaps = (left: Box, right: Box) =>
  left.x < right.x + right.width &&
  right.x < left.x + left.width &&
  left.y < right.y + right.height &&
  right.y < left.y + left.height;

function expectNoOverlaps(boxes: Box[]) {
  boxes.forEach((box, index) =>
    boxes.slice(index + 1).forEach((other) => expect(overlaps(box, other), JSON.stringify([box, other])).toBe(false)),
  );
}

describe('layoutFlowGraph', () => {
  it('reserves room for the labels of branching edges', () => {
    const condition = 'if they follow the messenger to the old mill';
    const graph = layoutFlowGraph(
      ['a', 'b', 'c', 'd', 'e'],
      [edge('a', 'b', condition), edge('a', 'c', condition), edge('a', 'd', condition), edge('b', 'e', condition)],
    );

    expect(graph.nodes.get('a')!.y).toBeLessThan(graph.nodes.get('b')!.y);
    expect(graph.edges.get('a>b')!.label!.text).toBe('if they follow the messenger to the…');
    expectNoOverlaps(boxesOf(graph));
  });

  it('lays out a cycle', () => {
    const graph = layoutFlowGraph(['a', 'b', 'c'], [edge('a', 'b'), edge('b', 'c'), edge('c', 'a', 'back again')]);

    expect(graph.edges.size).toBe(3);
    expect([...graph.edges.values()].every(({ path }) => /^M [-\d. QL]+$/.test(path))).toBe(true);
    expectNoOverlaps(boxesOf(graph));
  });

  it('puts nodes without an edge in rows below the graph', () => {
    const loose = Array.from({ length: 9 }, (_, index) => `loose-${index}`);
    const graph = layoutFlowGraph(['a', 'b', ...loose], [edge('a', 'b')]);

    expect(graph.nodes.size).toBe(11);
    expect(graph.nodes.get('loose-0')!.y).toBeGreaterThan(graph.nodes.get('b')!.y + flowGraphNodeHeight);
    expect(graph.width).toBeLessThan(5 * flowGraphNodeWidth);
    expectNoOverlaps(boxesOf(graph));
  });

  it('leaves out edges to unknown nodes', () => {
    const graph = layoutFlowGraph(['a'], [edge('a', 'gone')]);

    expect(graph.edges.size).toBe(0);
    expect(graph.nodes.get('a')).toEqual({ x: 0, y: 0 });
  });

  it('is empty without nodes', () => {
    expect(layoutFlowGraph([], [])).toMatchObject({ width: 0, height: 0 });
  });
});
