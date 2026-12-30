import { type Location, NavigationType } from 'react-router';

import type { DetailsScope, PeekOptions } from '../links/entry-peek-context';
import { hasSideTool, readSideTool } from './side-tool-url';
import { type ToolHistory, visitEntry } from './tool-history';

export type SideToolView = { toolId: string; entry: string | null };

export type SideToolsState = {
  isOpen: boolean;
  view: SideToolView | null;
  histories: Readonly<Record<string, ToolHistory>>;
  detailsScopes: Readonly<Record<string, DetailsScope | undefined>>;
  mountedIds: readonly string[];
  keepsFocus: boolean;
  focusRequests: number;
  location: Location;
  contextKey: string | null;
};

type Place = Pick<SideToolsState, 'location' | 'contextKey'>;
type Surroundings = { toolIds: readonly string[]; isDocked: boolean };

export function showView(state: SideToolsState, view: SideToolView): SideToolsState {
  return {
    ...state,
    isOpen: true,
    view,
    histories: { ...state.histories, [view.toolId]: visitEntry(state.histories[view.toolId], view.entry) },
    mountedIds: state.mountedIds.includes(view.toolId) ? state.mountedIds : [...state.mountedIds, view.toolId],
  };
}

export function openView(state: SideToolsState, view: SideToolView, options?: PeekOptions): SideToolsState {
  return {
    ...showView(state, view),
    keepsFocus: options?.keepsFocus ?? (state.isOpen && state.keepsFocus),
    focusRequests: options?.keepsFocus ? state.focusRequests : state.focusRequests + 1,
  };
}

export function rememberScope(state: SideToolsState, entry: string, scope: DetailsScope | undefined): SideToolsState {
  return { ...state, detailsScopes: { ...state.detailsScopes, [entry]: scope } };
}

export function hideView(state: SideToolsState): SideToolsState {
  return { ...state, isOpen: false };
}

export function startState(place: Place, { toolIds, isDocked }: Surroundings, storedId: string | null): SideToolsState {
  const params = new URLSearchParams(place.location.search);
  const closed: SideToolsState = {
    ...place,
    isOpen: false,
    view: null,
    histories: {},
    detailsScopes: {},
    mountedIds: [],
    keepsFocus: false,
    focusRequests: 0,
  };
  const linked = readSideTool(params, toolIds);
  const stored = storedId && toolIds.includes(storedId) ? { toolId: storedId, entry: null } : null;
  const view = linked ?? (isDocked && !hasSideTool(params) ? stored : null);

  return view ? showView(closed, view) : closed;
}

export function moveTo(
  state: SideToolsState,
  place: Place,
  navigationType: NavigationType,
  { toolIds, isDocked }: Surroundings,
): SideToolsState {
  const params = new URLSearchParams(place.location.search);
  const hasContextChanged = place.contextKey !== state.contextKey;
  const moved: SideToolsState = {
    ...state,
    ...place,
    ...(hasContextChanged && { histories: {}, detailsScopes: {}, mountedIds: [] }),
  };

  if (hasSideTool(params)) {
    const linked = readSideTool(params, toolIds);
    return linked ? showView(moved, linked) : hideView(moved);
  }
  if (navigationType === NavigationType.Pop || !isDocked) {
    return hideView(moved);
  }
  if (state.view && !toolIds.includes(state.view.toolId)) {
    return hideView(moved);
  }
  return hasContextChanged && state.isOpen && state.view
    ? showView(moved, { toolId: state.view.toolId, entry: null })
    : moved;
}
