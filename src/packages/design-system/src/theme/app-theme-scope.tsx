import type { ReactNode } from 'react';

import { AppThemeScopeRoot } from './app-theme-scope.styled';
import { PortalContainerContext } from './portal-container';

export function AppThemeScope({ children }: { children: ReactNode }) {
  return (
    <AppThemeScopeRoot data-app-theme="">
      <PortalContainerContext.Provider value={undefined}>{children}</PortalContainerContext.Provider>
    </AppThemeScopeRoot>
  );
}
