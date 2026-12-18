import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import type { AppCommand } from './app-command';
import { type AppCommands, createAppCommands } from './create-app-commands';

const AppCommandsContext = createContext<AppCommands | null>(null);

export function AppCommandsProvider({ children }: { children: ReactNode }) {
  const [appCommands] = useState(createAppCommands);

  return <AppCommandsContext.Provider value={appCommands}>{children}</AppCommandsContext.Provider>;
}

export function useAppCommands(): AppCommands {
  const appCommands = useContext(AppCommandsContext);
  if (!appCommands) {
    throw new Error('useAppCommands needs an AppCommandsProvider.');
  }
  return appCommands;
}

export function useRegisterAppCommands(commands: readonly AppCommand[]) {
  const appCommands = useAppCommands();

  useEffect(() => appCommands.register(commands), [appCommands, commands]);
}
