import { css, styled } from 'next-yak';

import { FlowGraphNodeTone } from './flow-graph-node-tone';

export const FlowGraphRoot = styled.div`
  --xy-background-color: var(--graph-bg);
  --xy-background-pattern-color: var(--graph-dot);
  --xy-edge-stroke: var(--border-strong);
  --xy-connectionline-stroke: var(--accent);

  position: relative;
  height: clamp(calc(var(--space-16) * 5), 60vh, calc(var(--space-16) * 10));
  min-width: 0;
  overflow: hidden;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--graph-bg);

  & > svg {
    position: absolute;
  }

  & .react-flow__node {
    border-radius: var(--radius-md);
    cursor: pointer;
  }

  & .react-flow__node:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  & .react-flow__edge:focus-visible {
    outline: none;
  }

  & .react-flow__handle {
    width: var(--space-3);
    height: var(--space-3);
    border: var(--border-width-thick) solid var(--graph-bg);
    border-radius: var(--radius-full);
    background: var(--accent);
  }

  & .react-flow__handle.target {
    opacity: 0;
  }

  & .react-flow__node:hover .react-flow__handle.target,
  & .react-flow__handle.target.connectingto {
    opacity: 1;
  }

  & .react-flow__handle:not(.connectable) {
    visibility: hidden;
  }
`;

export const FlowGraphNodeCard = styled.div<{ $tone: FlowGraphNodeTone }>`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--space-0-5);
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: var(--space-2) var(--space-3);
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface);
  box-shadow: var(--shadow-xs);
  transition: var(--transition-colors);

  &:hover {
    border-color: var(--accent);
    background: var(--surface-2);
  }

  ${({ $tone }) =>
    $tone === FlowGraphNodeTone.External &&
    css`
      border-style: dashed;
      background: transparent;
      box-shadow: none;
    `}

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const FlowGraphNodeLabel = styled.span<{ $lines: number }>`
  display: -webkit-box;
  overflow: hidden;
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  line-height: var(--line-height-tight);
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${({ $lines }) => $lines};
`;

export const FlowGraphNodeDescription = styled.span`
  overflow: hidden;
  color: var(--muted);
  font-size: var(--font-size-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const FlowGraphEdgePath = styled.path<{ $selected: boolean }>`
  fill: none;
  stroke: var(--muted);
  stroke-width: 1.5;

  .react-flow__edge:hover &,
  .react-flow__edge:focus-visible & {
    stroke: var(--accent);
    stroke-width: 2.5;
  }

  ${({ $selected }) =>
    $selected &&
    css`
      stroke: var(--accent);
      stroke-width: 2.5;
    `}
`;

export const FlowGraphEdgeHitArea = styled.path`
  fill: none;
  stroke: transparent;
  stroke-width: 24;
`;

export const FlowGraphArrowHead = styled.path`
  fill: var(--muted);
`;

export const FlowGraphEdgeLabelBox = styled.rect<{ $selected: boolean }>`
  fill: var(--graph-bg);
  stroke: var(--border);

  .react-flow__edge:hover &,
  .react-flow__edge:focus-visible & {
    stroke: var(--accent);
  }

  ${({ $selected }) =>
    $selected &&
    css`
      stroke: var(--accent);
    `}
`;

export const FlowGraphEdgeLabelText = styled.text`
  fill: var(--text-2);
  font-family: var(--font-sans);
  font-size: var(--font-size-xs);
  text-anchor: middle;
  dominant-baseline: central;
`;

export const FlowGraphControls = styled.div`
  display: flex;
  gap: var(--space-1);
  padding: var(--space-1);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
`;
