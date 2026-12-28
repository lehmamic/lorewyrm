import { useLingui } from '@lingui/react/macro';

import { Alert, Tone } from '@lorewyrm/design-system';

export function MissingStatblock() {
  const { t } = useLingui();

  return (
    <Alert
      tone={Tone.Info}
      title={t`This stat block no longer exists`}
      description={t`Choose another one when you edit the article.`}
    />
  );
}
