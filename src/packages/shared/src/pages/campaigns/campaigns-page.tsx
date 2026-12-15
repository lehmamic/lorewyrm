import { useLingui } from '@lingui/react/macro';
import { Swords } from 'lucide-react';

import { EmptyState } from '@dm-tool/design-system';

import { Page } from '../page';

export function CampaignsPage() {
  const { t } = useLingui();

  return (
    <Page title={t`Campaigns`} description={t`Plan and run your campaigns and one-shots.`}>
      <EmptyState
        icon={<Swords />}
        title={t`No campaigns yet`}
        description={t`Campaigns you lead or play in will be listed here.`}
      />
    </Page>
  );
}
