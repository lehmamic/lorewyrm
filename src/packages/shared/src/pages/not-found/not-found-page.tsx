import { useLingui } from '@lingui/react/macro';
import { Compass } from 'lucide-react';
import { Link } from 'react-router';

import { Button, ButtonVariant, ContentWidth, EmptyState } from '@lorewyrm/design-system';

import { AppPath } from '../../routing/app-path';
import { Page } from '../page';

export function NotFoundPage() {
  const { t } = useLingui();

  return (
    <Page width={ContentWidth.Form} title={t`Page not found`}>
      <EmptyState
        icon={<Compass />}
        title={t`This page does not exist`}
        description={t`The link may be outdated or mistyped.`}
        action={
          <Button asChild variant={ButtonVariant.Secondary}>
            <Link to={AppPath.Dashboard}>{t`Back to the dashboard`}</Link>
          </Button>
        }
      />
    </Page>
  );
}
