import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { createMemoryRouter, type RouteObject, RouterProvider } from 'react-router';
import { vi } from 'vitest';

import { ThemeProvider, Toaster } from '@lorewyrm/design-system';

import type { AccountUser } from '../account/account-user';
import { Locale } from '../i18n/locale';
import { LocaleProvider } from '../i18n/locale-provider';
import { type ImageGenerator, ImageGeneratorProvider } from '../images/image-generator-context';
import { defaultImageUrl, ImageUrlProvider } from '../images/image-url-context';
import type { Platform } from '../platform/platform';
import { PlatformProvider } from '../platform/platform-context';
import { SyncUserPreferences } from '../preferences/sync-user-preferences';
import { UserPreferencesProvider } from '../preferences/user-preferences-provider';
import { RefreshProvider } from '../refresh/refresh-provider';
import { createRelayEnvironment, type FetchGraphQL } from '../relay/create-relay-environment';
import { type AppRoutesOptions, createAppRoutes } from '../routing/create-app-routes';
import type { CreatePluginHost, PluginHost } from '../rule-engine/plugin-host';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { SessionProvider } from '../session/session-context';
import { createFixtureApi } from './api-fixtures';
import { createTestPlatform } from './test-platform';
import { createTestPluginHost } from './test-plugin-host';

export const testUser: AccountUser = { displayName: 'Mira Stone', email: 'mira@example.com' };

type RenderAppOptions = AppRoutesOptions & {
  path?: string;
  routes?: RouteObject[];
  locale?: Locale;
  fetchGraphQL?: FetchGraphQL;
  signOut?: () => void;
  pluginHost?: PluginHost;
  platform?: Platform;
  createPluginHost?: CreatePluginHost;
  syncPreferences?: boolean;
  isStrict?: boolean;
  imageGenerator?: ImageGenerator;
};

export function renderApp({
  path = '/',
  routes,
  locale = Locale.English,
  fetchGraphQL = createFixtureApi(),
  signOut = vi.fn(),
  pluginHost = createTestPluginHost(),
  platform = createTestPlatform(),
  createPluginHost,
  syncPreferences = false,
  isStrict = false,
  imageGenerator,
  ...routeOptions
}: RenderAppOptions = {}) {
  const router = createMemoryRouter(routes ?? createAppRoutes(routeOptions), { initialEntries: [path] });
  const environment = createRelayEnvironment(fetchGraphQL);

  const result = render(
    <Providers locale={locale} platform={platform}>
      <RelayEnvironmentProvider environment={environment}>
        <UserPreferencesProvider userKey={testUser.email ?? testUser.displayName}>
          {syncPreferences && <SyncUserPreferences />}
          <SessionProvider session={{ user: testUser, signOut }}>
            <ImageUrlProvider imageUrl={defaultImageUrl}>
              <ImageGeneratorProvider imageGenerator={imageGenerator}>
                <PluginHostProvider createPluginHost={createPluginHost ?? (() => pluginHost)}>
                  <RefreshProvider environment={environment}>
                    <RouterProvider router={router} />
                  </RefreshProvider>
                </PluginHostProvider>
              </ImageGeneratorProvider>
            </ImageUrlProvider>
          </SessionProvider>
        </UserPreferencesProvider>
      </RelayEnvironmentProvider>
    </Providers>,
    { reactStrictMode: isStrict },
  );

  return { ...result, router, fetchGraphQL, signOut, platform };
}

export function Providers({
  locale = Locale.English,
  platform = createTestPlatform(),
  children,
}: {
  locale?: Locale;
  platform?: Platform;
  children: ReactNode;
}) {
  return (
    <PlatformProvider platform={platform}>
      <ThemeProvider storageKey="dm-tool-theme">
        <LocaleProvider initial={locale}>
          {children}
          <Toaster regionLabel="Notifications" closeLabel="Dismiss" />
        </LocaleProvider>
      </ThemeProvider>
    </PlatformProvider>
  );
}
