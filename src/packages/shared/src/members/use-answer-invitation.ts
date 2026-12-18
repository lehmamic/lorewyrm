import { useCallback } from 'react';
import { useNavigate } from 'react-router';

import { useErrorToast } from '../feedback/use-error-toast';
import { AppPath, campaignPath, worldPath } from '../routing/app-path';
import { useAcceptInvitationMutation } from './use-accept-invitation-mutation';
import { useDeclineInvitationMutation } from './use-decline-invitation-mutation';

export function invitationTargetPath(target: { campaignId?: string | null; worldId?: string | null }): string {
  return target.campaignId
    ? campaignPath(target.campaignId)
    : target.worldId
      ? worldPath(target.worldId)
      : AppPath.Dashboard;
}

export function useAnswerInvitation(token: string) {
  const navigate = useNavigate();
  const showError = useErrorToast();
  const accepting = useAcceptInvitationMutation();
  const declining = useDeclineInvitationMutation();
  const { execute: executeAccept } = accepting;
  const { execute: executeDecline } = declining;

  const accept = useCallback(async () => {
    try {
      const { acceptInvitation } = await executeAccept({ token });
      void navigate(invitationTargetPath(acceptInvitation.invitation ?? {}), { replace: true });
    } catch (error) {
      showError(error);
    }
  }, [executeAccept, navigate, showError, token]);

  const decline = useCallback(async () => {
    try {
      await executeDecline({ token });
      return true;
    } catch (error) {
      showError(error);
      return false;
    }
  }, [executeDecline, showError, token]);

  return { accept, decline, isAccepting: accepting.isProcessing, isDeclining: declining.isProcessing };
}
