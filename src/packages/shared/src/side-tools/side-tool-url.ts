import type { SideToolView } from './side-tools-state';

const toolName = 'tool';
const entryName = 'entry';

export const sideToolNavigation = { isSideToolChange: true };

export function isSideToolNavigation(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'isSideToolChange' in state;
}

export function hasSideTool(params: URLSearchParams): boolean {
  return Boolean(params.get(toolName));
}

export function readSideTool(params: URLSearchParams, toolIds: readonly string[]): SideToolView | null {
  const toolId = params.get(toolName);

  return toolId && toolIds.includes(toolId) ? { toolId, entry: params.get(entryName) || null } : null;
}

export function writeSideTool(params: URLSearchParams, view: SideToolView | null): URLSearchParams {
  const next = new URLSearchParams(params);
  next.delete(toolName);
  next.delete(entryName);

  if (view) {
    next.set(toolName, view.toolId);
  }
  if (view?.entry) {
    next.set(entryName, view.entry);
  }
  return next;
}
