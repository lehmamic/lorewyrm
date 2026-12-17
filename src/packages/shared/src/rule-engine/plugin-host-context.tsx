import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import type { CreatePluginHost, PluginHost, PluginHostContext as HostContext } from './plugin-host';

const PluginHostContext = createContext<PluginHost | null>(null);

export function PluginHostProvider({
  createPluginHost,
  context = {},
  children,
}: {
  createPluginHost: CreatePluginHost;
  context?: HostContext;
  children: ReactNode;
}) {
  const [host] = useState(() => createPluginHost(context));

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
