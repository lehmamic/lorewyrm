import { useLingui } from '@lingui/react/macro';
import { Link } from 'react-router';

import { Alert, Button, ButtonVariant, ControlSize, Tone } from '@lorewyrm/design-system';

type EntryVersionNoticeProps = {
  version: string;
  shownSource: string;
  applyingSource: string;
  applyingPath: string;
};

export function EntryVersionNotice({ version, shownSource, applyingSource, applyingPath }: EntryVersionNoticeProps) {
  const { t } = useLingui();

  if (shownSource !== version) {
    return (
      <Alert
        tone={Tone.Info}
        title={t`The version from ${version} is not available to you`}
        description={t`You see the version from ${shownSource}.`}
      />
    );
  }

  if (shownSource === applyingSource) {
    return <Alert tone={Tone.Info} title={t`This is the version from ${version}. It applies here.`} />;
  }

  return (
    <Alert
      tone={Tone.Info}
      title={t`This is the version from ${version}`}
      description={t`The version from ${applyingSource} applies here.`}
      action={
        <Button asChild variant={ButtonVariant.Link} size={ControlSize.Small}>
          <Link to={applyingPath}>{t`Show the version that applies`}</Link>
        </Button>
      }
    />
  );
}
