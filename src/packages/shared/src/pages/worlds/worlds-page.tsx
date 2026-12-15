import { useLingui } from '@lingui/react/macro';
import { Globe } from 'lucide-react';

import { EmptyState } from '@dm-tool/design-system';

import { Page } from '../page';

export function WorldsPage() {
  const { t } = useLingui();

  return (
    <Page title={t`Worldbuilding`} description={t`Build the worlds your campaigns are set in.`}>
      <EmptyState
        icon={<Globe />}
        title={t`No worlds yet`}
        description={t`Worlds you own or contribute to will be listed here.`}
      />
    </Page>
  );
}
