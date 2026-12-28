import { useLingui } from '@lingui/react/macro';

import { Alert, Button, Tone } from '@lorewyrm/design-system';

export function PurchasesNotLoaded({ onRetry }: { onRetry: () => void }) {
  const { t } = useLingui();

  return (
    <Alert
      tone={Tone.Danger}
      title={t`The purchases could not be loaded`}
      description={t`Check your connection and try again.`}
      action={<Button onClick={onRetry}>{t`Try again`}</Button>}
    />
  );
}
