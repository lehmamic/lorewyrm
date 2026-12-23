import { useLingui } from '@lingui/react/macro';

import { Alert, Tone } from '@lorewyrm/design-system';

export function BaseMissingAlert() {
  const { t } = useLingui();

  return (
    <Alert
      tone={Tone.Warning}
      title={t`The base of this stat block is not available`}
      description={t`It was deleted or its book is locked. You see only the values that were changed here.`}
    />
  );
}
