import { createContext, useContext } from 'react';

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
