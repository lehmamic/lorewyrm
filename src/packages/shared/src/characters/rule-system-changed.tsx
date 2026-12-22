import { useLingui } from '@lingui/react/macro';

import { Alert, Tone } from '@lorewyrm/design-system';

export function RuleSystemChanged() {
  const { t } = useLingui();

  return (
    <Alert
      tone={Tone.Warning}
      title={t`This character belongs to another rule system`}
      description={t`The campaign has changed its rule system. The character is kept but cannot be shown or edited here.`}
    />
  );
}
