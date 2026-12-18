import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import type { CreatePluginHost, PluginHost } from './plugin-host';

const PluginHostContext = createContext<PluginHost | null>(null);

export function PluginHostProvider({
  createPluginHost,
  children,
}: {
  createPluginHost: CreatePluginHost;
  children: ReactNode;
}) {
  const [host] = useState(() => createPluginHost());

  useEffect(() => () => host.dispose(), [host]);

  return <PluginHostContext.Provider value={host}>{children}</PluginHostContext.Provider>;
}

export function usePluginHost(): PluginHost {
  const host = useContext(PluginHostContext);
  if (!host) {
    throw new Error('usePluginHost needs a PluginHostProvider.');
  }
  return host;
}
