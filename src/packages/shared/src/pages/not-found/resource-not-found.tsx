import { useLingui } from '@lingui/react/macro';
import { Compass } from 'lucide-react';
import { Link } from 'react-router';

import { Button, ButtonVariant, ContentWidth, EmptyState } from '@lorewyrm/design-system';

import { Page } from '../page';

export function ResourceNotFound({ backTo, backLabel }: { backTo: string; backLabel: string }) {
  const { t } = useLingui();

  return (
    <Page width={ContentWidth.Form} title={t`Not found`}>
      <EmptyState
        icon={<Compass />}
        title={t`This does not exist or you have no access`}
        description={t`It may have been deleted, or you are not a member.`}
        action={
          <Button asChild variant={ButtonVariant.Secondary}>
            <Link to={backTo}>{backLabel}</Link>
          </Button>
        }
      />
    </Page>
  );
}
