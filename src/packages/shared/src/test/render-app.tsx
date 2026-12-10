import { ThemeProvider, Toaster } from '@dm-tool/design-system';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { vi } from 'vitest';
import type { AccountUser } from '../account/account-user';
import { LocaleProvider } from '../i18n/locale-provider';
import { Locale } from '../i18n/locale';
import { createRelayEnvironment, type FetchGraphQL } from '../relay/create-relay-environment';
import { createAppRoutes, type AppRoutesOptions } from '../routing/create-app-routes';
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
