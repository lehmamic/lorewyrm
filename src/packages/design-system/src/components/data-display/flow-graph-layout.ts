import { graphlib, layout } from '@dagrejs/dagre';

export type FlowGraphPoint = { x: number; y: number };

export type FlowGraphLabelBox = FlowGraphPoint & { text: string; width: number; height: number };

export type FlowGraphLayout = {
  nodes: Map<string, FlowGraphPoint>;
  edges: Map<string, { path: string; label: FlowGraphLabelBox | null }>;
  width: number;
  height: number;
};

type LayoutEdge = { id: string; source: string; target: string; label?: string };

export const flowGraphNodeWidth = 208;
export const flowGraphNodeHeight = 56;

const labelMaxLength = 36;
const labelCharacterWidth = 6.8;
const labelPadding = 16;
const labelHeight = 22;
const looseColumns = 4;
const looseGap = 24;

export function layoutFlowGraph(nodeIds: readonly string[], allEdges: readonly LayoutEdge[]): FlowGraphLayout {
  const known = new Set(nodeIds);
  const edges = allEdges.filter((edge) => known.has(edge.source) && known.has(edge.target));
  const connected = new Set(edges.flatMap((edge) => [edge.source, edge.target]));
  const hasLabels = edges.some((edge) => edge.label);
  const graph = new graphlib.Graph({ multigraph: true });
  graph.setGraph({ rankdir: 'TB', nodesep: hasLabels ? 48 : 32, ranksep: hasLabels ? 36 : 48, edgesep: 24 });

  for (const id of nodeIds.filter((candidate) => connected.has(candidate))) {
    graph.setNode(id, { width: flowGraphNodeWidth, height: flowGraphNodeHeight });
  }
  for (const edge of edges) {
    const text = edge.label ? shorten(edge.label) : '';
    graph.setEdge(
      edge.source,
      edge.target,
      text
        ? { width: text.length * labelCharacterWidth + labelPadding, height: labelHeight, labelpos: 'c' }
        : { width: 0, height: 0 },
      edge.id,
    );
  }
  if (connected.size > 0) {
    layout(graph);
  }

  const nodes = new Map<string, FlowGraphPoint>();
  for (const id of connected) {
    const { x, y } = graph.node(id) as FlowGraphPoint;
    nodes.set(id, { x: x - flowGraphNodeWidth / 2, y: y - flowGraphNodeHeight / 2 });
  }

  const connectedHeight = Math.max(0, ...[...nodes.values()].map(({ y }) => y + flowGraphNodeHeight));
  const looseTop = connected.size > 0 ? connectedHeight + looseGap * 2 : 0;
  nodeIds
    .filter((id) => !connected.has(id))
    .forEach((id, index) =>
      nodes.set(id, {
        x: (index % looseColumns) * (flowGraphNodeWidth + looseGap),
        y: looseTop + Math.floor(index / looseColumns) * (flowGraphNodeHeight + looseGap),
      }),
    );

  const positions = [...nodes.values()];

  return {
    nodes,
    edges: new Map(
      edges.map((edge) => {
        const { points, x, y, width, height } = graph.edge(edge.source, edge.target, edge.id) as {
          points: FlowGraphPoint[];
        } & FlowGraphLabelBox;
        return [
          edge.id,
          {
            path: smoothPath(points),
            label: edge.label ? { text: shorten(edge.label), x, y, width, height } : null,
          },
        ];
      }),
    ),
    width: Math.max(0, ...positions.map(({ x }) => x + flowGraphNodeWidth)),
    height: Math.max(0, ...positions.map(({ y }) => y + flowGraphNodeHeight)),
  };
}

function shorten(text: string): string {
  return text.length > labelMaxLength ? `${text.slice(0, labelMaxLength - 1).trimEnd()}…` : text;
}

function smoothPath(points: readonly FlowGraphPoint[]): string {
  const [first, ...rest] = points.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }));
  const last = rest.at(-1);

  if (!first || !last) {
    return '';
  }

  const curves = rest.slice(0, -1).map((point, index) => {
    const next = rest[index + 1]!;
    const end = index === rest.length - 2 ? last : { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 };
    return `Q ${point.x} ${point.y} ${end.x} ${end.y}`;
  });

  return [`M ${first.x} ${first.y}`, ...(curves.length > 0 ? curves : [`L ${last.x} ${last.y}`])].join(' ');
}
