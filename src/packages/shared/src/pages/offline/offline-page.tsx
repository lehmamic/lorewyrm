import { useLingui } from '@lingui/react/macro';
import { CloudOff, RefreshCw } from 'lucide-react';

import {
  AppShell,
  AppShellBrand,
  AppShellHeader,
  AppShellMain,
  Button,
  ButtonVariant,
  ContentWidth,
  EmptyState,
  Heading,
  HeadingSize,
  Logo,
  LogoSize,
} from '@lorewyrm/design-system';

import { useIsOnline } from '../../refresh/use-is-online';
import { Page } from '../page';

type OfflinePageProps = { isLoading: boolean; onRetry: () => void };

export function OfflinePage({ isLoading, onRetry }: OfflinePageProps) {
  const { t } = useLingui();
  const isOnline = useIsOnline();

  return (
    <AppShell
      header={
        <AppShellHeader>
          <AppShellBrand>
            <Logo size={LogoSize.Small} label="Lorewyrm" />
          </AppShellBrand>
        </AppShellHeader>
      }
    >
      <AppShellMain>
        <Page width={ContentWidth.Form}>
          <div role="status">
            <EmptyState
              icon={<CloudOff />}
              title={
                <Heading level={1} size={HeadingSize.Medium}>
                  {isOnline ? t`Lorewyrm cannot be reached` : t`Offline`}
                </Heading>
              }
              description={t`Your campaigns are on the server. Lorewyrm goes on by itself once the connection is back.`}
              action={
                <Button
                  variant={ButtonVariant.Primary}
                  iconStart={<RefreshCw aria-hidden />}
                  isLoading={isLoading}
                  onClick={onRetry}
                >
                  {t`Try again`}
                </Button>
              }
            />
          </div>
        </Page>
      </AppShellMain>
    </AppShell>
  );
}
