import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { toast, Tone } from '@lorewyrm/design-system';

import { usePlatform } from './platform-context';

export function useCopyLink() {
  const { t } = useLingui();
  const { links } = usePlatform();

  return useCallback(
    async (path: string, copiedTitle: string) => {
      try {
        await links.copy(path);
        toast({ title: copiedTitle, tone: Tone.Success });
      } catch {
        toast({
          title: t`The link could not be copied`,
          description: t`Allow access to the clipboard and try again.`,
          tone: Tone.Danger,
        });
      }
    },
    [links, t],
  );
}
