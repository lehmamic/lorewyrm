import { createContext, useContext, useEffect } from 'react';

import type { PeekOptions } from '../links/entry-peek-context';
import type { SideTool } from './side-tool';
import type { SideToolsState, SideToolView } from './side-tools-state';

export type SideTools = {
  tools: readonly SideTool[];
  state: SideToolsState;
  shown: SideToolView | null;
  isSheet: boolean;
  open: (view: SideToolView, options?: PeekOptions) => void;
  openTool: (toolId: string, options?: PeekOptions) => void;
  close: () => void;
  leave: () => void;
  returnFocus: () => void;
};

export const SideToolsContext = createContext<SideTools | null>(null);

export function useSideTools(): SideTools {
  const sideTools = useContext(SideToolsContext);

  if (!sideTools) {
    throw new Error('useSideTools needs a SideToolsProvider');
  }
  return sideTools;
}

export type OfferSideTool = (toolId: string) => () => void;

export const OfferSideToolContext = createContext<OfferSideTool | null>(null);

export function useOfferSideTool(toolId: string) {
  const offer = useContext(OfferSideToolContext);

  if (!offer) {
    throw new Error('useOfferSideTool needs a SideToolsProvider');
  }
  useEffect(() => offer(toolId), [offer, toolId]);
}
