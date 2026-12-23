import { useLingui } from '@lingui/react/macro';

import { Alert, Tone } from '@lorewyrm/design-system';

export function StatblockHoldAlert({ version }: { version: string }) {
  const { t } = useLingui();

  return (
    <Alert
      tone={Tone.Warning}
      role="status"
      title={t`This stat block is not converted to version ${version} of the rules`}
      description={t`It shows the stored values. Check them, then edit and save the stat block to take over the new version.`}
    />
  );
}
