import { createContext, useContext } from 'react';

import type { LinkIndex } from './link-index';

export const LinkIndexContext = createContext<LinkIndex | null>(null);

export function useLinkIndex(): LinkIndex | null {
  return useContext(LinkIndexContext);
}

export const RefreshLinksContext = createContext<() => void>(() => undefined);

export function useRefreshLinks(): () => void {
  return useContext(RefreshLinksContext);
}
