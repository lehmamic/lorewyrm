import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { useCopyLink } from '../platform/use-copy-link';
import { invitationPath } from '../routing/app-path';

export function useCopyInvitationLink() {
  const { t } = useLingui();
  const copyLink = useCopyLink();

  return useCallback((token: string) => copyLink(invitationPath(token), t`Invitation link copied`), [copyLink, t]);
}
