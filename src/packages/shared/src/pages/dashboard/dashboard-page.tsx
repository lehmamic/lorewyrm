import { useLingui } from '@lingui/react/macro';
import { CalendarDays } from 'lucide-react';

import { EmptyState } from '@dm-tool/design-system';

import { useSession } from '../../session/session-context';
import { Page } from '../page';

export function DashboardPage() {
  const { t } = useLingui();
  const { user } = useSession();
  const name = user.displayName;

  return (
    <Page title={t`Welcome, ${name}`} description={t`Your campaigns, worlds and next sessions at a glance.`}>
      <EmptyState
        icon={<CalendarDays />}
        title={t`Nothing planned yet`}
        description={t`Upcoming sessions and open tasks from your campaigns will show up here.`}
      />
    </Page>
  );
}
