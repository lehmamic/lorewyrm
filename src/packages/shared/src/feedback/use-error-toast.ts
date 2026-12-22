import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { toast, Tone } from '@lorewyrm/design-system';

import { MutationError } from '../relay/use-promise-mutation';

export function useErrorToast() {
  const { t } = useLingui();

  return useCallback(
    (error: unknown) =>
      toast({
        title: t`That did not work`,
        description: error instanceof MutationError ? error.message : t`Please try again.`,
        tone: Tone.Danger,
      }),
    [t],
  );
}
