import { useLingui } from '@lingui/react/macro';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { Button, ButtonVariant, SettingRow, SettingsSection, Skeleton } from '@lorewyrm/design-system';

import { QueryBoundary } from '../../relay/query-boundary';
import { useSession } from '../../session/session-context';
import type { accountSettingsQuery } from './__generated__/accountSettingsQuery.graphql';

function ApiVersion() {
  const data = useLazyLoadQuery<accountSettingsQuery>(
    graphql`
      query accountSettingsQuery {
        apiVersion
      }
    `,
    {},
  );

  return <span translate="no">{data.apiVersion}</span>;
}

export function AccountSettings() {
  const { t } = useLingui();
  const { signOut } = useSession();

  return (
    <SettingsSection title={t`Account`}>
      <SettingRow label={t`Sign-in`} hint={t`You sign in with your Lorewyrm account.`} />
      <SettingRow label={t`API version`}>
        <QueryBoundary
          fallback={<Skeleton width="var(--space-16)" height="var(--space-4)" />}
          errorFallback={t`Not available`}
        >
          <ApiVersion />
        </QueryBoundary>
      </SettingRow>
      <SettingRow label={t`Sign out`} hint={t`Ends your session on this device.`}>
        <Button variant={ButtonVariant.Secondary} onClick={signOut}>
          {t`Sign out`}
        </Button>
      </SettingRow>
    </SettingsSection>
  );
}
