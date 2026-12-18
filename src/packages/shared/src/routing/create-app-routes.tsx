import { Navigate, type RouteObject } from 'react-router';

import { CampaignThemeScope } from '../campaign-theme/campaign-theme-scope';
import { CampaignArticlesPage } from '../pages/articles/campaign-articles-page';
import { WorldWikiPage } from '../pages/articles/world-wiki-page';
import { CampaignMembersPage } from '../pages/campaigns/campaign-members-page';
import { CampaignOverviewPage } from '../pages/campaigns/campaign-overview-page';
import { CampaignSettingsPage } from '../pages/campaigns/campaign-settings-page';
import { CampaignsPage } from '../pages/campaigns/campaigns-page';
import { NewCampaignPage } from '../pages/campaigns/new-campaign-page';
import { CampaignCharactersPage } from '../pages/characters/campaign-characters-page';
import { CharacterPage } from '../pages/characters/character-page';
import { CharacterWorkflowPage } from '../pages/characters/character-workflow-page';
import { DashboardPage } from '../pages/dashboard/dashboard-page';
import { InvitationPage } from '../pages/invitations/invitation-page';
import { NotFoundPage } from '../pages/not-found/not-found-page';
import type { SettingsExtension } from '../pages/settings/settings-extension';
import { SettingsPage } from '../pages/settings/settings-page';
import { SettingsSectionId } from '../pages/settings/settings-section-id';
import { NewWorldPage } from '../pages/worlds/new-world-page';
import { WorldMembersPage } from '../pages/worlds/world-members-page';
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
            {
              path: ':campaignId',
              element: <CampaignThemeScope />,
              children: [
                { index: true, element: <CampaignOverviewPage /> },
                { path: 'settings', element: <CampaignSettingsPage /> },
                { path: 'members', element: <CampaignMembersPage /> },
                { path: 'articles', element: <CampaignArticlesPage /> },
                { path: 'articles/:articleId', element: <CampaignArticlesPage /> },
                { path: 'characters', element: <CampaignCharactersPage /> },
                { path: 'characters/:characterId', element: <CharacterPage /> },
                { path: 'characters/:characterId/workflow', element: <CharacterWorkflowPage /> },
              ],
            },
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
            { path: ':worldId/members', element: <WorldMembersPage /> },
            { path: ':worldId/wiki', element: <WorldWikiPage /> },
            { path: ':worldId/wiki/:articleId', element: <WorldWikiPage /> },
          ],
        },
        { path: 'invitations/:token', element: <InvitationPage /> },
        { path: 'settings', element: <Navigate to={SettingsSectionId.Profile} replace /> },
        { path: 'settings/:section', element: <SettingsPage extensions={settingsExtensions} /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ];
}
