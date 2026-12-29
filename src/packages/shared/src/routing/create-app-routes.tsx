import type { ReactNode } from 'react';
import { Navigate, type NonIndexRouteObject, type RouteObject } from 'react-router';

import { AdminBook } from '../pages/admin/admin-book';
import { AdminBooks } from '../pages/admin/admin-books';
import { AdminCleanup } from '../pages/admin/admin-cleanup';
import { AdminCleanupReferences } from '../pages/admin/admin-cleanup-references';
import { AdminContentPack } from '../pages/admin/admin-content-pack';
import { AdminExtensions } from '../pages/admin/admin-extensions';
import { AdminMigration } from '../pages/admin/admin-migration';
import { AdminMigrations } from '../pages/admin/admin-migrations';
import { AdminPage } from '../pages/admin/admin-page';
import { AdminPlugin } from '../pages/admin/admin-plugin';
import { AdminUsers } from '../pages/admin/admin-users';
import { AdministratorArea } from '../pages/admin/administrator-area';
import { CampaignArticlesPage } from '../pages/articles/campaign-articles-page';
import { CampaignPlanPage } from '../pages/articles/campaign-plan-page';
import { WorldWikiPage } from '../pages/articles/world-wiki-page';
import { CampaignMembersPage } from '../pages/campaigns/campaign-members-page';
import { CampaignOverviewPage } from '../pages/campaigns/campaign-overview-page';
import { CampaignSettingsPage } from '../pages/campaigns/campaign-settings-page';
import { CampaignsPage } from '../pages/campaigns/campaigns-page';
import { NewCampaignPage } from '../pages/campaigns/new-campaign-page';
import { CampaignCharactersPage } from '../pages/characters/campaign-characters-page';
import { CharacterPage } from '../pages/characters/character-page';
import { CharacterWorkflowPage } from '../pages/characters/character-workflow-page';
import { MyCharactersPage } from '../pages/characters/my-characters-page';
import { BookReaderPage } from '../pages/compendium/book-reader-page';
import { CompendiumEntryPage } from '../pages/compendium/compendium-entry-page';
import { CompendiumPage } from '../pages/compendium/compendium-page';
import { DashboardPage } from '../pages/dashboard/dashboard-page';
import { CampaignEncountersPage } from '../pages/encounters/campaign-encounters-page';
import { InvitationPage } from '../pages/invitations/invitation-page';
import { NotFoundPage } from '../pages/not-found/not-found-page';
import { CampaignNpcsPage } from '../pages/npcs/campaign-npcs-page';
import { PrintCharacterPage, PrintCharacterSpellsPage } from '../pages/print/print-character-page';
import { PrintCompendiumPage } from '../pages/print/print-compendium-page';
import { PrintStatblockPage } from '../pages/print/print-statblock-page';
import { PrintStoryPage } from '../pages/print/print-story-page';
import { CampaignSessionsPage } from '../pages/sessions/campaign-sessions-page';
import { SessionRunPage } from '../pages/sessions/session-run-page';
import type { SettingsExtension } from '../pages/settings/settings-extension';
import { SettingsPage } from '../pages/settings/settings-page';
import { SettingsSectionId } from '../pages/settings/settings-section-id';
import { CampaignStatblocksPage } from '../pages/statblocks/campaign-statblocks-page';
import { CampaignStoryPage } from '../pages/story/campaign-story-page';
import { NewWorldPage } from '../pages/worlds/new-world-page';
import { WorldMembersPage } from '../pages/worlds/world-members-page';
import { WorldOverviewPage } from '../pages/worlds/world-overview-page';
import { WorldSettingsPage } from '../pages/worlds/world-settings-page';
import { WorldsPage } from '../pages/worlds/worlds-page';
import { AppShellLayout } from '../shell/app-shell-layout';
import type { SideTool } from '../side-tools/side-tool';
import { adminBooksPath, adminExtensionsPath, adminUsersPath } from './app-path';
import { type AppRouteHandle, ContextKind } from './context-kind';
import { RouteError } from './route-error';

export type AppRoutesOptions = {
  settingsExtensions?: SettingsExtension[];
  shellExtension?: ReactNode;
  shellActions?: ReactNode;
  sideTools?: readonly SideTool[];
};

const campaignContext = { context: ContextKind.Campaign } satisfies AppRouteHandle;
const worldContext = { context: ContextKind.World } satisfies AppRouteHandle;

export function createAppRoutes({
  settingsExtensions = [],
  shellExtension,
  shellActions,
  sideTools,
}: AppRoutesOptions = {}): RouteObject[] {
  const routes: NonIndexRouteObject[] = [
    {
      element: <AppShellLayout extension={shellExtension} actions={shellActions} sideTools={sideTools} />,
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
              children: [
                { index: true, element: <CampaignOverviewPage /> },
                { path: 'sessions/:sessionId?', element: <CampaignSessionsPage /> },
                { path: 'sessions/new', element: <CampaignSessionsPage isCreating /> },
                { path: 'sessions/:sessionId/logs/new', element: <CampaignSessionsPage isWritingLog /> },
                { path: 'sessions/:sessionId/run', element: <SessionRunPage /> },
                { path: 'story', element: <CampaignStoryPage /> },
                { path: 'settings', element: <CampaignSettingsPage /> },
                { path: 'members', element: <CampaignMembersPage /> },
                { path: 'encounters/:encounterId?', element: <CampaignEncountersPage /> },
                { path: 'encounters/new', element: <CampaignEncountersPage isCreating /> },
                { path: 'plan/:articleId?', element: <CampaignPlanPage /> },
                { path: 'plan/new', element: <CampaignPlanPage isCreating /> },
                { path: 'npcs/:articleId?', element: <CampaignNpcsPage /> },
                { path: 'npcs/new', element: <CampaignNpcsPage isCreating /> },
                { path: 'articles', element: <CampaignArticlesPage /> },
                { path: 'articles/new', element: <CampaignArticlesPage isCreating /> },
                { path: 'articles/:articleId', element: <CampaignArticlesPage /> },
                { path: 'compendium', element: <CompendiumPage /> },
                { path: 'compendium/entries/:entryId', element: <CompendiumEntryPage /> },
                { path: 'compendium/books', element: <CompendiumPage showsBooks /> },
                { path: 'compendium/books/:bookId/:chapterId?/:sectionId?', element: <BookReaderPage /> },
                { path: 'statblocks', element: <CampaignStatblocksPage /> },
                { path: 'statblocks/new', element: <CampaignStatblocksPage isCreating /> },
                { path: 'statblocks/:statblockId', element: <CampaignStatblocksPage /> },
                { path: 'characters', element: <CampaignCharactersPage /> },
                { path: 'characters/:characterId', element: <CharacterPage /> },
                { path: 'characters/:characterId/workflow', element: <CharacterWorkflowPage /> },
              ],
            },
          ],
        },
        { path: 'characters', element: <MyCharactersPage /> },
        { path: 'characters/:characterId', element: <CharacterPage /> },
        { path: 'characters/:characterId/workflow', element: <CharacterWorkflowPage /> },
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
            { path: ':worldId/wiki/new', element: <WorldWikiPage isCreating /> },
            { path: ':worldId/wiki/:articleId', element: <WorldWikiPage /> },
          ],
        },
        { path: 'invitations/:token', element: <InvitationPage /> },
        { path: 'compendium', element: <CompendiumPage /> },
        { path: 'compendium/entries/:entryId', element: <CompendiumEntryPage /> },
        { path: 'compendium/books', element: <CompendiumPage showsBooks /> },
        { path: 'compendium/books/:bookId/:chapterId?/:sectionId?', element: <BookReaderPage /> },
        {
          element: <AdministratorArea />,
          children: [
            {
              path: 'admin',
              element: <AdminPage />,
              children: [
                { index: true, element: <Navigate to={adminBooksPath} replace /> },
                { path: 'books', element: <AdminBooks /> },
                { path: 'books/:bookId', element: <AdminBook /> },
                { path: 'users', element: <AdminUsers /> },
                { path: 'migrations', element: <AdminMigrations /> },
                { path: 'migrations/:runId', element: <AdminMigration /> },
                { path: 'extensions', element: <AdminExtensions /> },
                { path: 'extensions/plugins/:systemId', element: <AdminPlugin /> },
                { path: 'extensions/packs/:packId', element: <AdminContentPack /> },
                { path: 'packs', element: <Navigate to={adminExtensionsPath} replace /> },
                { path: 'cleanup', element: <AdminCleanup /> },
                { path: 'cleanup/packs/:packId', element: <AdminCleanupReferences /> },
                { path: 'cleanup/entries/:entryId', element: <AdminCleanupReferences /> },
                { path: 'cleanup/entries/:entryId/layers/:packId', element: <AdminCleanupReferences /> },
              ],
            },
          ],
        },
        { path: 'settings/books', element: <Navigate to={adminUsersPath} replace /> },
        { path: 'settings', element: <Navigate to={SettingsSectionId.Profile} replace /> },
        { path: 'settings/:section', element: <SettingsPage extensions={settingsExtensions} /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
    { path: 'campaigns/:campaignId/characters/:characterId/print', element: <PrintCharacterPage /> },
    { path: 'campaigns/:campaignId/characters/:characterId/print/spells', element: <PrintCharacterSpellsPage /> },
    { path: 'characters/:characterId/print', element: <PrintCharacterPage /> },
    { path: 'characters/:characterId/print/spells', element: <PrintCharacterSpellsPage /> },
    { path: 'campaigns/:campaignId/story/print', element: <PrintStoryPage /> },
    { path: 'campaigns/:campaignId/compendium/print', element: <PrintCompendiumPage /> },
    { path: 'campaigns/:campaignId/statblocks/:statblockId/print', element: <PrintStatblockPage /> },
  ];

  // Why: the inner error element keeps the shell around a failed page, so the person can move on.
  return routes.map((route) => ({
    ...route,
    errorElement: <RouteError />,
    children: route.children && [{ errorElement: <RouteError />, children: route.children }],
  }));
}
