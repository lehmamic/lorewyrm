import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { Button, ButtonVariant, ControlSize, toast } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useRefreshLinks } from '../links/link-index-context';
import { characterPath } from '../routing/app-path';
import type { CharacterStatus } from './character-status';
import { useAssignCharacterMutation } from './use-assign-character-mutation';
import { useChangeCharacterOwnerMutation } from './use-change-character-owner-mutation';
import { useChangeCharacterStatusMutation } from './use-change-character-status-mutation';
import { useCharacterLabels } from './use-character-labels';
import { useDeleteCharacterMutation } from './use-delete-character-mutation';
import { useNpcGroupActions } from './use-npc-group-actions';
import { useRemoveCharacterFromCampaignMutation } from './use-remove-character-from-campaign-mutation';
import { useRestoreCharacterMutation } from './use-restore-character-mutation';
import { useTransferCharacterMutation } from './use-transfer-character-mutation';

type CurrentCampaign = { readonly campaignId: string; readonly name?: string | null; readonly viewerCanOpen: boolean };

export type AssignableCharacter = { id: string; name: string; currentCampaign: CurrentCampaign | null };

type CharacterActionsOptions = {
  onChanged?: () => void;
  onGone?: () => void;
  onRestored?: (id: string) => void;
};

export type CharacterActions = ReturnType<typeof useCharacterActions>;

export function useCharacterActions({ onChanged, onGone, onRestored }: CharacterActionsOptions = {}) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const refreshLinks = useRefreshLinks();
  const { statusLabel, campaignName } = useCharacterLabels();
  const status = useChangeCharacterStatusMutation();
  const assignment = useAssignCharacterMutation();
  const removal = useRemoveCharacterFromCampaignMutation();
  const owner = useChangeCharacterOwnerMutation();
  const copying = useTransferCharacterMutation();
  const deletion = useDeleteCharacterMutation();
  const restoring = useRestoreCharacterMutation();
  const [deletedIds, setDeletedIds] = useState<readonly string[]>([]);

  const attempt = async (action: () => Promise<unknown>): Promise<boolean> => {
    try {
      await action();
      onChanged?.();
      refreshLinks();
      return true;
    } catch (error) {
      showError(error);
      return false;
    }
  };
  const npcGroup = useNpcGroupActions(attempt);
  const undo = (action: () => Promise<unknown>) => () => void attempt(action);

  const show = (id: string) => setDeletedIds((ids) => ids.filter((candidate) => candidate !== id));

  const remove = async (id: string, name: string) => {
    setDeletedIds((ids) => [...ids, id]);
    if (!(await attempt(() => deletion.execute({ id })))) {
      show(id);
      return;
    }
    onGone?.();
    showUndo({
      title: t`Deleted ${name}`,
      onUndo: undo(async () => {
        await restoring.execute({ id });
        show(id);
        onRestored?.(id);
      }),
    });
  };

  const changeStatus = async (id: string, name: string, previous: CharacterStatus, next: CharacterStatus) => {
    const label = statusLabel(next);
    if (await attempt(() => status.execute({ input: { id, status: next } }))) {
      showUndo({
        title: t`Status of ${name}: ${label}`,
        onUndo: undo(() => status.execute({ input: { id, status: previous } })),
      });
    }
  };

  const assign = async ({ id, name, currentCampaign }: AssignableCharacter, campaign: { id: string; name: string }) => {
    const isAssigned = await attempt(() => assignment.execute({ input: { id, campaignId: campaign.id } }));
    if (!isAssigned) {
      return false;
    }
    const title = t`${name} now plays in ${campaign.name}`;
    if (currentCampaign && !currentCampaign.viewerCanOpen) {
      toast({ title });
      return true;
    }
    showUndo({
      title,
      onUndo: undo(() =>
        currentCampaign
          ? assignment.execute({ input: { id, campaignId: currentCampaign.campaignId } })
          : removal.execute({ input: { id } }),
      ),
    });
    return true;
  };

  const leave = async (id: string, name: string, campaign: CurrentCampaign, viewerIsOwner: boolean) => {
    if (!(await attempt(() => removal.execute({ input: { id } })))) {
      return;
    }
    const title = t`Took ${name} out of ${campaignName(campaign.name)}`;
    if (viewerIsOwner && campaign.viewerCanOpen) {
      showUndo({ title, onUndo: undo(() => assignment.execute({ input: { id, campaignId: campaign.campaignId } })) });
    } else {
      toast({ title, description: viewerIsOwner ? undefined : t`The player can assign the character again.` });
    }
  };

  const changeOwner = async (id: string, name: string, previous: string | null, next: string | null) => {
    let canChangeBack = false;
    const isChanged = await attempt(async () => {
      const response = await owner.execute({ input: { id, ownerId: next } });
      canChangeBack = response.changeCharacterOwner.character?.viewerCanChangeOwner ?? false;
    });
    const title = t`Changed the player of ${name}`;
    if (isChanged && !canChangeBack) {
      toast({ title });
    } else if (isChanged) {
      showUndo({
        title,
        onUndo: undo(() => owner.execute({ input: { id, ownerId: previous } })),
      });
    }
    return isChanged;
  };

  const transfer = async (id: string, name: string, campaign: { id: string; name: string }) => {
    let copyId: string | undefined;
    const isCopied = await attempt(async () => {
      const response = await copying.execute({ input: { id, campaignId: campaign.id } });
      copyId = response.transferCharacter.character?.id;
    });
    if (isCopied && copyId) {
      const copy = copyId;
      showUndo({
        title: t`Copied ${name} to ${campaign.name}`,
        description: (
          <Button
            variant={ButtonVariant.Link}
            size={ControlSize.Small}
            onClick={() => void navigate(characterPath(campaign.id, copy))}
          >
            {t`Open the copy`}
          </Button>
        ),
        onUndo: undo(() => deletion.execute({ id: copy })),
      });
    }
    return isCopied;
  };

  return {
    ...npcGroup,
    deletedIds,
    remove,
    changeStatus,
    assign,
    leave,
    changeOwner,
    transfer,
    isAssigning: assignment.isProcessing,
    isChangingOwner: owner.isProcessing,
    isTransferring: copying.isProcessing,
  };
}
