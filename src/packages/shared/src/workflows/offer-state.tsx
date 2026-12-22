import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Alert, Button, Spinner, Text, Tone } from '@lorewyrm/design-system';

import { OfferStatus } from '../rule-engine/rule-entries/use-offered-entries';

type OfferStateProps = {
  status: OfferStatus;
  isEmpty: boolean;
  onRetry: () => void;
  children: ReactNode;
};

export function OfferState({ status, isEmpty, onRetry, children }: OfferStateProps) {
  const { t } = useLingui();

  if (status === OfferStatus.Loading) {
    return <Spinner label={t`Loading the options`} />;
  }
  if (status === OfferStatus.Failed) {
    return (
      <Alert
        tone={Tone.Danger}
        title={t`The options could not be loaded`}
        description={t`Check your connection and try again.`}
        action={<Button onClick={onRetry}>{t`Try again`}</Button>}
      />
    );
  }
  return isEmpty ? <Text>{t`There is nothing to choose here.`}</Text> : children;
}
