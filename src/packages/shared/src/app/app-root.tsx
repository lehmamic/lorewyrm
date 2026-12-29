import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useState } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { type DataRouter, type RouteObject, RouterProvider } from 'react-router';

import { Spinner, Theme, ThemeProvider, Toaster } from '@lorewyrm/design-system';

import type { AccountUser } from '../account/account-user';
import { LocaleProvider, useLocale } from '../i18n/locale-provider';
import type { MessageCatalogs } from '../i18n/message-catalogs';
import { type ImageGenerator, ImageGeneratorProvider } from '../images/image-generator-context';
import { defaultImageUrl, type ImageUrl, ImageUrlProvider } from '../images/image-url-context';
import { OfflinePage } from '../pages/offline/offline-page';
import type { SettingsExtension } from '../pages/settings/settings-extension';
import { SignInPage } from '../pages/sign-in/sign-in-page';
import type { Platform } from '../platform/platform';
import { PlatformProvider, usePlatform } from '../platform/platform-context';
import { SyncUserPreferences } from '../preferences/sync-user-preferences';
import { forgetUnsavedPreferences } from '../preferences/unsaved-preferences';
import { UserPreferencesProvider } from '../preferences/user-preferences-provider';
import { RefreshProvider } from '../refresh/refresh-provider';
import { createRelayEnvironment, type FetchGraphQL } from '../relay/create-relay-environment';
import { createAppRoutes } from '../routing/create-app-routes';
import type { CreatePluginHost } from '../rule-engine/plugin-host';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import type { AppSession } from '../session/app-session';
import { SessionProvider } from '../session/session-context';
import type { SideTool } from '../side-tools/side-tool';
import { LoadingScreen } from './app-root.styled';

export const themeStorageKey = 'dm-tool-theme';

export type CreateRouter = (routes: RouteObject[]) => DataRouter;

export type AppRootProps = {
  title: string;
  session: AppSession;
  fetchGraphQL: FetchGraphQL;
  createRouter: CreateRouter;
  settingsExtensions?: SettingsExtension[];
  shellExtension?: ReactNode;
  shellActions?: ReactNode;
  shellAside?: ReactNode;
  sideTools?: readonly SideTool[];
  appCatalogs?: MessageCatalogs;
  imageUrl?: ImageUrl;
  imageGenerator?: ImageGenerator;
  createPluginHost?: CreatePluginHost;
  platform: Platform;
};

type SignedInAppProps = Pick<
  AppRootProps,
  | 'fetchGraphQL'
  | 'createRouter'
  | 'settingsExtensions'
  | 'shellExtension'
  | 'shellActions'
  | 'shellAside'
  | 'sideTools'
  | 'imageUrl'
  | 'imageGenerator'
  | 'createPluginHost'
> & {
  user: AccountUser;
  signOut: () => void;
};

function OptionalPluginHost({
  createPluginHost,
  children,
}: {
  createPluginHost: CreatePluginHost | undefined;
  children: ReactNode;
}) {
  return createPluginHost ? (
    <PluginHostProvider createPluginHost={createPluginHost}>{children}</PluginHostProvider>
  ) : (
    children
  );
}

function SignedInApp({
  user,
  signOut,
  fetchGraphQL,
  createRouter,
  settingsExtensions,
  shellExtension,
  shellActions,
  shellAside,
  sideTools,
  imageUrl = defaultImageUrl,
  imageGenerator,
  createPluginHost,
}: SignedInAppProps) {
  const { storage } = usePlatform();
  const [environment] = useState(() => createRelayEnvironment(fetchGraphQL));
  const [router] = useState(() =>
    createRouter(createAppRoutes({ settingsExtensions, shellExtension, shellActions, shellAside, sideTools })),
  );

  const forgetAndSignOut = () => {
    forgetUnsavedPreferences(storage);
    signOut();
  };

  return (
    <RelayEnvironmentProvider environment={environment}>
      <UserPreferencesProvider userKey={user.email ?? user.displayName}>
        <SyncUserPreferences />
        <SessionProvider session={{ user, signOut: forgetAndSignOut }}>
          <ImageUrlProvider imageUrl={imageUrl}>
            <ImageGeneratorProvider imageGenerator={imageGenerator}>
              <OptionalPluginHost createPluginHost={createPluginHost}>
                <RefreshProvider environment={environment}>
                  <RouterProvider router={router} />
                </RefreshProvider>
              </OptionalPluginHost>
            </ImageGeneratorProvider>
          </ImageUrlProvider>
        </SessionProvider>
      </UserPreferencesProvider>
    </RelayEnvironmentProvider>
  );
}

function SessionGate({ title, session, ...props }: Omit<AppRootProps, 'appCatalogs' | 'platform'>) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const [hasResolved, setHasResolved] = useState(false);

  if (!session.isLoading && !hasResolved) {
    setHasResolved(true);
  }

  if (!hasResolved && !session.user) {
    return (
      <LoadingScreen>
        <Spinner label={t`Loading`} />
      </LoadingScreen>
    );
  }

  if (!session.user && session.unreachable) {
    return <OfflinePage isLoading={session.isLoading} onRetry={session.unreachable.retry} />;
  }

  if (!session.user) {
    return <SignInPage title={title} isLoading={session.isLoading} onSignIn={() => session.signIn(locale)} />;
  }

  return <SignedInApp user={session.user} signOut={session.signOut} {...props} />;
}

function LocalizedToaster() {
  const { t } = useLingui();

  return <Toaster regionLabel={t`Notifications`} closeLabel={t`Dismiss`} />;
}

export function AppRoot({ appCatalogs, platform, ...props }: AppRootProps) {
  return (
    <PlatformProvider platform={platform}>
      <ThemeProvider storageKey={themeStorageKey} initialTheme={Theme.System}>
        <LocaleProvider appCatalogs={appCatalogs}>
          <SessionGate {...props} />
          <LocalizedToaster />
        </LocaleProvider>
      </ThemeProvider>
    </PlatformProvider>
  );
}
