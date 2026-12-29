import { createContext, useContext, useSyncExternalStore } from 'react';

import type { AppInstallation, InstallState } from '../service-worker/app-installation';
import type { AppUpdates, AppUpdatesState } from '../service-worker/app-updates';

export const AppUpdatesContext = createContext<AppUpdates | null>(null);

export const AppInstallationContext = createContext<AppInstallation | null>(null);

export function useAppUpdates(): AppUpdates {
  const updates = useContext(AppUpdatesContext);
  if (!updates) {
    throw new Error('useAppUpdates must be used inside an AppUpdatesContext');
  }
  return updates;
}

export function useAppUpdatesState(): AppUpdatesState {
  const updates = useAppUpdates();
  return useSyncExternalStore(updates.subscribe, updates.snapshot);
}

export function useAppInstallation(): AppInstallation {
  const installation = useContext(AppInstallationContext);
  if (!installation) {
    throw new Error('useAppInstallation must be used inside an AppInstallationContext');
  }
  return installation;
}

export function useInstallState(): InstallState {
  const installation = useAppInstallation();
  return useSyncExternalStore(installation.subscribe, installation.snapshot);
}
