import { Navigate, type RouteObject } from 'react-router';

import { CampaignsPage } from '../pages/campaigns/campaigns-page';
import { DashboardPage } from '../pages/dashboard/dashboard-page';
import { NotFoundPage } from '../pages/not-found/not-found-page';
import type { SettingsExtension } from '../pages/settings/settings-extension';
import { SettingsPage } from '../pages/settings/settings-page';
import { SettingsSectionId } from '../pages/settings/settings-section-id';
import { WorldsPage } from '../pages/worlds/worlds-page';
import { AppShellLayout } from '../shell/app-shell-layout';
import { type AppRouteHandle, ContextKind } from './context-kind';

export type AppRoutesOptions = {
  settingsExtensions?: SettingsExtension[];
};

export function createAppRoutes({ settingsExtensions = [] }: AppRoutesOptions = {}): RouteObject[] {
  return [
    {
      element: <AppShellLayout />,
      children: [
        { index: true, element: <DashboardPage /> },
        {
          path: 'campaigns',
          element: <CampaignsPage />,
          handle: { context: ContextKind.Campaign } satisfies AppRouteHandle,
        },
        { path: 'worlds', element: <WorldsPage />, handle: { context: ContextKind.World } satisfies AppRouteHandle },
        { path: 'settings', element: <Navigate to={SettingsSectionId.Profile} replace /> },
        { path: 'settings/:section', element: <SettingsPage extensions={settingsExtensions} /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ];
}
