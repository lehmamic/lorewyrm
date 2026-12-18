import '@xyflow/react/dist/base.css';

import {
  Background,
  BackgroundVariant,
  type Connection,
  type Edge,
  type EdgeProps,
  Handle,
  type Node,
  type NodeProps,
  Panel,
  Position,
  ReactFlow,
  type ReactFlowInstance,
  ReactFlowProvider,
  useKeyPress,
  useReactFlow,
} from '@xyflow/react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { type KeyboardEvent, useCallback, useEffect, useId, useMemo, useRef } from 'react';

import { ControlSize } from '../core/control-size';
import { IconButton } from '../core/icon-button';
import {
  FlowGraphArrowHead,
  FlowGraphControls,
  FlowGraphEdgeHitArea,
  FlowGraphEdgeLabelBox,
  FlowGraphEdgeLabelText,
  FlowGraphEdgePath,
  FlowGraphNodeCard,
  FlowGraphNodeDescription,
  FlowGraphNodeLabel,
  FlowGraphRoot,
} from './flow-graph.styled';
import {
  type FlowGraphLabelBox,
  type FlowGraphLayout,
  flowGraphNodeHeight,
  flowGraphNodeWidth,
  layoutFlowGraph,
} from './flow-graph-layout';
import { FlowGraphNodeTone } from './flow-graph-node-tone';

export type FlowGraphNode = {
  id: string;
  label: string;
  description?: string;
  tone?: FlowGraphNodeTone;
};

export type FlowGraphEdge = {
  id: string;
  source: string;
  target: string;
  label?: string;
  ariaLabel: string;
};

export type FlowGraphTexts = {
  zoomIn: string;
  zoomOut: string;
  fitView: string;
  nodeHint: string;
  edgeHint: string;
  connectFrom: string;
  connectTo: string;
};

export type FlowGraphProps = {
  label: string;
  nodes: readonly FlowGraphNode[];
  edges: readonly FlowGraphEdge[];
  texts: FlowGraphTexts;
  onOpenNode?: (id: string) => void;
  selectedEdgeId?: string | null;
  onSelectEdge?: (id: string | null) => void;
  onConnect?: (source: string, target: string) => void;
  className?: string;
};

type CardNode = Node<FlowGraphNode & Pick<FlowGraphTexts, 'connectFrom' | 'connectTo'>, 'card'>;
type PathEdge = Edge<{ path: string; label: FlowGraphLabelBox | null; markerId: string }, 'routed'>;

const readableZoom = 0.75;
const margin = 24;
const handleSize = 12;

function CardNodeView({ data, isConnectable }: NodeProps<CardNode>) {
  return (
    <FlowGraphNodeCard $tone={data.tone ?? FlowGraphNodeTone.Default} title={data.label}>
      <Handle
        type="target"
        position={Position.Top}
        isConnectable={isConnectable}
        title={data.connectTo}
        aria-label={data.connectTo}
      />
      <FlowGraphNodeLabel $lines={data.description ? 1 : 2}>{data.label}</FlowGraphNodeLabel>
      {data.description && <FlowGraphNodeDescription>{data.description}</FlowGraphNodeDescription>}
      <Handle
        type="source"
        position={Position.Bottom}
        isConnectable={isConnectable}
        title={data.connectFrom}
        aria-label={data.connectFrom}
      />
    </FlowGraphNodeCard>
  );
}

function PathEdgeView({ data, selected = false }: EdgeProps<PathEdge>) {
  if (!data) {
    return null;
  }

  const { path, label, markerId } = data;

  return (
    <>
      <FlowGraphEdgePath $selected={selected} d={path} markerEnd={`url(#${markerId})`} />
      <FlowGraphEdgeHitArea d={path} />
      {label && (
        <>
          <FlowGraphEdgeLabelBox
            $selected={selected}
            x={label.x - label.width / 2}
            y={label.y - label.height / 2}
            width={label.width}
            height={label.height}
            rx={label.height / 2}
          />
          <FlowGraphEdgeLabelText x={label.x} y={label.y}>
            {label.text}
          </FlowGraphEdgeLabelText>
        </>
      )}
    </>
  );
}

const nodeTypes = { card: CardNodeView };
const edgeTypes = { routed: PathEdgeView };

function GraphControls({ texts, duration }: { texts: FlowGraphTexts; duration: number }) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();

  return (
    <Panel position="bottom-right">
      <FlowGraphControls>
        <IconButton
          size={ControlSize.Small}
          label={texts.zoomOut}
          icon={<Minus aria-hidden />}
          onClick={() => void zoomOut({ duration })}
        />
        <IconButton
          size={ControlSize.Small}
          label={texts.zoomIn}
          icon={<Plus aria-hidden />}
          onClick={() => void zoomIn({ duration })}
        />
        <IconButton
          size={ControlSize.Small}
          label={texts.fitView}
          icon={<Maximize aria-hidden />}
          onClick={() => void fitView({ padding: 0.1, maxZoom: 1, duration })}
        />
      </FlowGraphControls>
    </Panel>
  );
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function FlowGraphCanvas({
  label,
  nodes,
  edges,
  texts,
  onOpenNode,
  selectedEdgeId = null,
  onSelectEdge,
  onConnect,
  className,
}: FlowGraphProps) {
  const root = useRef<HTMLDivElement>(null);
  const instance = useRef<ReactFlowInstance<CardNode, PathEdge> | null>(null);
  const markerId = `flow-graph-arrow-${useId()}`;
  const isZoomKeyPressed = useKeyPress(['Meta', 'Control']);
  const graph = useMemo(
    () =>
      layoutFlowGraph(
        nodes.map((node) => node.id),
        edges,
      ),
    [edges, nodes],
  );

  const place = useCallback((target: FlowGraphLayout) => {
    if (!root.current || !instance.current || target.nodes.size === 0) {
      return;
    }

    const { clientWidth, clientHeight } = root.current;
    const fitWidth = (clientWidth - 2 * margin) / target.width;
    const fitHeight = (clientHeight - 2 * margin) / target.height;
    const zoom = Math.min(1, Math.max(readableZoom, Math.min(fitWidth, fitHeight)));
    const isFullyVisible = target.height * zoom <= clientHeight - 2 * margin;

    void instance.current.setViewport({
      x: (clientWidth - target.width * zoom) / 2,
      y: isFullyVisible ? (clientHeight - target.height * zoom) / 2 : margin,
      zoom,
    });
  }, []);

  const placedIds = useRef<string | null>(null);
  useEffect(() => {
    const ids = nodes.map((node) => node.id).join(' ');
    if (instance.current && placedIds.current !== ids) {
      placedIds.current = ids;
      place(graph);
    }
  }, [graph, nodes, place]);

  const cards = useMemo(
    () =>
      nodes.map((node): CardNode => ({
        id: node.id,
        type: 'card',
        position: graph.nodes.get(node.id)!,
        width: flowGraphNodeWidth,
        height: flowGraphNodeHeight,
        handles: [
          { type: 'target', position: Position.Top, y: -handleSize / 2 },
          { type: 'source', position: Position.Bottom, y: flowGraphNodeHeight - handleSize / 2 },
        ].map((handle) => ({
          ...(handle as { type: 'source' | 'target'; position: Position; y: number }),
          x: (flowGraphNodeWidth - handleSize) / 2,
          width: handleSize,
          height: handleSize,
        })),
        data: { ...node, connectFrom: texts.connectFrom, connectTo: texts.connectTo },
        ariaRole: 'button',
        ariaLabel: [node.label, node.description].filter(Boolean).join(', '),
      })),
    [graph, nodes, texts.connectFrom, texts.connectTo],
  );

  const paths = useMemo(
    () =>
      edges
        .filter((edge) => graph.edges.has(edge.id))
        .map((edge): PathEdge => ({
          id: edge.id,
          type: 'routed',
          source: edge.source,
          target: edge.target,
          selected: edge.id === selectedEdgeId,
          data: { ...graph.edges.get(edge.id)!, markerId },
          ariaRole: onSelectEdge ? 'button' : 'img',
          ariaLabel: edge.ariaLabel,
        })),
    [edges, graph, markerId, onSelectEdge, selectedEdgeId],
  );

  const canConnect = ({ source, target }: Connection | PathEdge) =>
    source !== target && !edges.some((edge) => edge.source === source && edge.target === target);

  const openFocused = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      onSelectEdge?.(null);
      return;
    }
    if (event.key !== 'Enter' && event.key !== ' ') {
      return;
    }

    const element = event.target as Element;
    const id = element.getAttribute('data-id');

    if (id && element.classList.contains('react-flow__node')) {
      event.preventDefault();
      onOpenNode?.(id);
    } else if (id && element.classList.contains('react-flow__edge')) {
      event.preventDefault();
      onSelectEdge?.(id);
    }
  };

  return (
    <FlowGraphRoot ref={root} className={className} onKeyDown={openFocused}>
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="10"
            markerHeight="10"
            markerUnits="userSpaceOnUse"
            orient="auto"
          >
            <FlowGraphArrowHead d="M 0 0 L 10 5 L 0 10 z" />
          </marker>
        </defs>
      </svg>
      <ReactFlow
        aria-label={label}
        nodes={cards}
        edges={paths}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onInit={(created) => {
          instance.current = created;
          placedIds.current = nodes.map((node) => node.id).join(' ');
          place(graph);
        }}
        ariaLabelConfig={{
          'node.a11yDescription.default': texts.nodeHint,
          'node.a11yDescription.keyboardDisabled': texts.nodeHint,
          'edge.a11yDescription.default': texts.edgeHint,
        }}
        minZoom={0.3}
        maxZoom={1.5}
        preventScrolling={isZoomKeyPressed}
        zoomOnScroll={false}
        zoomOnDoubleClick={false}
        nodesDraggable={false}
        nodesConnectable={Boolean(onConnect)}
        elementsSelectable={false}
        nodesFocusable
        edgesFocusable={Boolean(onSelectEdge)}
        connectionRadius={flowGraphNodeHeight}
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        isValidConnection={canConnect}
        onConnect={({ source, target }) => onConnect?.(source, target)}
        onNodeClick={(event, node) => {
          if (!(event.target as Element).closest('.react-flow__handle')) {
            onOpenNode?.(node.id);
          }
        }}
        onEdgeClick={(_, edge) => onSelectEdge?.(edge.id)}
        onPaneClick={() => onSelectEdge?.(null)}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} />
        <GraphControls texts={texts} duration={prefersReducedMotion() ? 0 : 200} />
      </ReactFlow>
    </FlowGraphRoot>
  );
}

export function FlowGraph(props: FlowGraphProps) {
  return (
    <ReactFlowProvider>
      <FlowGraphCanvas {...props} />
    </ReactFlowProvider>
  );
}
