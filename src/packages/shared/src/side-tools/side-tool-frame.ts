import { createContext, useContext } from 'react';

export type SideToolFrame = {
  goBack?: (() => void) | null;
  goForward?: (() => void) | null;
  onLeave?: () => void;
  close?: () => void;
  staysHere?: boolean;
};

export const SideToolFrameContext = createContext<SideToolFrame>({});

export function useSideToolFrame(): SideToolFrame {
  return useContext(SideToolFrameContext);
}
