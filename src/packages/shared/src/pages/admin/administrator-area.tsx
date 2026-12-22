import { useLingui } from '@lingui/react/macro';
import { ShieldUser } from 'lucide-react';
import { Link, Outlet } from 'react-router';

import { Button, EmptyState } from '@lorewyrm/design-system';

import { AdministratorOnly } from '../../account/administrator-only';
import { AppPath } from '../../routing/app-path';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';

function AdministratorsOnly() {
  const { t } = useLingui();

  return (
    <Page title={t`Administration`}>
      <EmptyState
        icon={<ShieldUser />}
        title={t`Only administrators can open this area`}
        description={t`The role "administrator" is given in Keycloak, not here. It applies after you sign out and in again.`}
        action={
          <Button asChild>
            <Link to={AppPath.Dashboard}>{t`Back to the dashboard`}</Link>
          </Button>
        }
      />
    </Page>
  );
}

export function AdministratorArea() {
  return (
    <PageQueryBoundary>
      <AdministratorOnly otherwise={<AdministratorsOnly />}>
        <Outlet />
      </AdministratorOnly>
    </PageQueryBoundary>
  );
}
