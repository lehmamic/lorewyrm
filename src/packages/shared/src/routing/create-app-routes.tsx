import type { ReactNode } from 'react';
import { Navigate, type RouteObject } from 'react-router';

import { CampaignArticlesPage } from '../pages/articles/campaign-articles-page';
import { WorldWikiPage } from '../pages/articles/world-wiki-page';
import { CampaignMembersPage } from '../pages/campaigns/campaign-members-page';
import { CampaignOverviewPage } from '../pages/campaigns/campaign-overview-page';
import { CampaignSettingsPage } from '../pages/campaigns/campaign-settings-page';
import { CampaignsPage } from '../pages/campaigns/campaigns-page';
import { NewCampaignPage } from '../pages/campaigns/new-campaign-page';
import { BookReaderPage } from '../pages/compendium/book-reader-page';
import { BooksPage } from '../pages/compendium/books-page';
import { CompendiumEntryPage } from '../pages/compendium/compendium-entry-page';
import { CompendiumPage } from '../pages/compendium/compendium-page';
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
  shellExtension?: ReactNode;
};

const campaignContext = { context: ContextKind.Campaign } satisfies AppRouteHandle;
const worldContext = { context: ContextKind.World } satisfies AppRouteHandle;

export function createAppRoutes({ settingsExtensions = [], shellExtension }: AppRoutesOptions = {}): RouteObject[] {
  return [
    {
      element: <AppShellLayout extension={shellExtension} />,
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
            { path: ':campaignId/members', element: <CampaignMembersPage /> },
            { path: ':campaignId/articles', element: <CampaignArticlesPage /> },
            { path: ':campaignId/articles/:articleId', element: <CampaignArticlesPage /> },
            { path: ':campaignId/compendium', element: <CompendiumPage /> },
            { path: ':campaignId/compendium/entries/:entryId', element: <CompendiumEntryPage /> },
            { path: ':campaignId/compendium/books', element: <BooksPage /> },
            {
              path: ':campaignId/compendium/books/:bookId/:chapterId?/:sectionId?',
              element: <BookReaderPage />,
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
