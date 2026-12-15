import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { createMemoryRouter, type RouteObject, RouterProvider } from 'react-router';
import { vi } from 'vitest';

import { ThemeProvider, Toaster } from '@dm-tool/design-system';

import type { AccountUser } from '../account/account-user';
import { Locale } from '../i18n/locale';
import { LocaleProvider } from '../i18n/locale-provider';
import { createRelayEnvironment, type FetchGraphQL } from '../relay/create-relay-environment';
import { type AppRoutesOptions, createAppRoutes } from '../routing/create-app-routes';
import { SessionProvider } from '../session/session-context';

export const testUser: AccountUser = { displayName: 'Mira Stone', email: 'mira@example.com' };

type RenderAppOptions = AppRoutesOptions & {
  path?: string;
  routes?: RouteObject[];
  locale?: Locale;
  fetchGraphQL?: FetchGraphQL;
  signOut?: () => void;
};

export function renderApp({
  path = '/',
  routes,
  locale = Locale.English,
  fetchGraphQL = vi.fn<FetchGraphQL>(async () => ({ data: { apiVersion: '1.2.3' } })),
  signOut = vi.fn(),
  ...routeOptions
}: RenderAppOptions = {}) {
  const router = createMemoryRouter(routes ?? createAppRoutes(routeOptions), { initialEntries: [path] });
  const environment = createRelayEnvironment(fetchGraphQL);

  const result = render(
    <Providers locale={locale}>
      <RelayEnvironmentProvider environment={environment}>
        <SessionProvider session={{ user: testUser, signOut }}>
          <RouterProvider router={router} />
        </SessionProvider>
      </RelayEnvironmentProvider>
    </Providers>,
  );

  return { ...result, router, fetchGraphQL, signOut };
}

export function Providers({ locale = Locale.English, children }: { locale?: Locale; children: ReactNode }) {
  return (
    <ThemeProvider storageKey="dm-tool-theme">
      <LocaleProvider initial={locale}>
        {children}
        <Toaster regionLabel="Notifications" closeLabel="Dismiss" />
      </LocaleProvider>
    </ThemeProvider>
  );
}
