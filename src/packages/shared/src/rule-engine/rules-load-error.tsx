import { useLingui } from '@lingui/react/macro';

import { Alert, Button, Tone } from '@lorewyrm/design-system';

export function RulesLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useLingui();

  return (
    <Alert
      tone={Tone.Danger}
      title={t`The rule system could not be loaded`}
      description={t`Check your connection. Nothing is lost.`}
      action={<Button onClick={onRetry}>{t`Try again`}</Button>}
    />
  );
}
