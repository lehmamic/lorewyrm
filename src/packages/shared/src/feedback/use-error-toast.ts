import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { toast, Tone } from '@lorewyrm/design-system';

import { useErrorMessage } from './use-error-message';

const errorToastDuration = 10_000;

export function useErrorToast() {
  const { t } = useLingui();
  const messageOf = useErrorMessage();

  return useCallback(
    (error: unknown) =>
      toast({
        title: t`That did not work`,
        description: messageOf(error),
        tone: Tone.Danger,
        duration: errorToastDuration,
      }),
    [messageOf, t],
  );
}
