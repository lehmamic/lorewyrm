import { Navigate, type RouteObject } from 'react-router';

import { CampaignOverviewPage } from '../pages/campaigns/campaign-overview-page';
import { CampaignSettingsPage } from '../pages/campaigns/campaign-settings-page';
import { CampaignsPage } from '../pages/campaigns/campaigns-page';
import { NewCampaignPage } from '../pages/campaigns/new-campaign-page';
import { DashboardPage } from '../pages/dashboard/dashboard-page';
import { NotFoundPage } from '../pages/not-found/not-found-page';
import type { SettingsExtension } from '../pages/settings/settings-extension';
import { SettingsPage } from '../pages/settings/settings-page';
import { SettingsSectionId } from '../pages/settings/settings-section-id';
import { NewWorldPage } from '../pages/worlds/new-world-page';
import { WorldOverviewPage } from '../pages/worlds/world-overview-page';
import { WorldSettingsPage } from '../pages/worlds/world-settings-page';
import { WorldsPage } from '../pages/worlds/worlds-page';
import { AppShellLayout } from '../shell/app-shell-layout';
import { type AppRouteHandle, ContextKind } from './context-kind';

export type AppRoutesOptions = {
  settingsExtensions?: SettingsExtension[];
};

const campaignContext = { context: ContextKind.Campaign } satisfies AppRouteHandle;
const worldContext = { context: ContextKind.World } satisfies AppRouteHandle;

export function createAppRoutes({ settingsExtensions = [] }: AppRoutesOptions = {}): RouteObject[] {
  return [
    {
      element: <AppShellLayout />,
      children: [
        { index: true, element: <DashboardPage /> },
        {
          path: 'campaigns',
          handle: campaignContext,
          children: [
            { index: true, element: <CampaignsPage /> },
            { path: 'new', element: <NewCampaignPage /> },
            { path: ':campaignId', element: <CampaignOverviewPage /> },
            { path: ':campaignId/settings', element: <CampaignSettingsPage /> },
          ],
        },
        {
          path: 'worlds',
          handle: worldContext,
          children: [
            { index: true, element: <WorldsPage /> },
            { path: 'new', element: <NewWorldPage /> },
            { path: ':worldId', element: <WorldOverviewPage /> },
            { path: ':worldId/settings', element: <WorldSettingsPage /> },
          ],
        },
        { path: 'settings', element: <Navigate to={SettingsSectionId.Profile} replace /> },
        { path: 'settings/:section', element: <SettingsPage extensions={settingsExtensions} /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ];
}
