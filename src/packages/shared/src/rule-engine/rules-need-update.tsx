import { useLingui } from '@lingui/react/macro';
import { Link } from 'react-router';

import { Alert, Button, Tone } from '@lorewyrm/design-system';

import { usePlatform } from '../platform/platform-context';

export function RulesNeedUpdate() {
  const { t } = useLingui();
  const { clientUpdate } = usePlatform();

  if ('settingsPath' in clientUpdate) {
    return (
      <Alert
        tone={Tone.Warning}
        title={t`Update the Studio to use this rule system`}
        description={t`The rule system needs a newer version of the Studio. Nothing is lost.`}
        action={
          <Button asChild>
            <Link to={clientUpdate.settingsPath}>{t`Open updates`}</Link>
          </Button>
        }
      />
    );
  }
  return (
    <Alert
      tone={Tone.Warning}
      title={t`Reload the page to use this rule system`}
      description={t`The rule system needs the current version of the app. Nothing is lost.`}
      action={<Button onClick={clientUpdate.reload}>{t`Reload page`}</Button>}
    />
  );
}
