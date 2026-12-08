import { Logo, LogoSize, ThemeProvider, Toaster } from '@dm-tool/design-system';
import { AccountActions, HomePage } from '@dm-tool/shared';
import { useBffSession } from './auth/use-bff-session';

export function App() {
  const session = useBffSession();

  return (
    <ThemeProvider storageKey="dm-tool-theme">
      <HomePage
        title="Lorewyrm"
        logo={<Logo size={LogoSize.Large} />}
        actions={
          <AccountActions
            user={session.user}
            isLoading={session.isLoading}
            onSignIn={session.signIn}
            onSignOut={session.signOut}
          />
        }
      />
      <Toaster regionLabel="Notifications" closeLabel="Dismiss" />
    </ThemeProvider>
  );
}
