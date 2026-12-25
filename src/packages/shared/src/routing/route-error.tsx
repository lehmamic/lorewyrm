import { useLingui } from '@lingui/react/macro';
import { useRouteError } from 'react-router';

import { Alert, ContentWidth, Tone } from '@lorewyrm/design-system';

import { useErrorMessage } from '../feedback/use-error-message';
import { Page } from '../pages/page';

export function RouteError() {
  const { t } = useLingui();
  const messageOf = useErrorMessage();
  const error = useRouteError();

  return (
    <Page width={ContentWidth.Form} title={t`This page could not be shown`}>
      <Alert tone={Tone.Danger} description={messageOf(error)} />
    </Page>
  );
}
