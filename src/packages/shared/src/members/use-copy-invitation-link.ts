import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { toast, Tone } from '@dm-tool/design-system';

import { usePlatform } from '../platform/platform-context';
import { invitationPath } from '../routing/app-path';

export function useCopyInvitationLink() {
  const { t } = useLingui();
  const { links } = usePlatform();

  return useCallback(
    async (token: string) => {
      try {
        await links.copy(invitationPath(token));
        toast({ title: t`Invitation link copied`, tone: Tone.Success });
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
