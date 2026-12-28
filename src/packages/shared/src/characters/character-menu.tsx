import { useLingui } from '@lingui/react/macro';
import {
  BookOpen,
  CircleDot,
  Copy,
  DoorOpen,
  EllipsisVertical,
  Image,
  Printer,
  Trash2,
  UserRoundCog,
  VenetianMask,
} from 'lucide-react';
import { type Ref, useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  IconButton,
} from '@lorewyrm/design-system';

import { campaignNpcsPath, characterPrintPath, characterSpellsPrintPath } from '../routing/app-path';
import type { characterMenu_character$key } from './__generated__/characterMenu_character.graphql';
import { CharacterDialog } from './character-dialog';
import { CharacterDialogs } from './character-dialogs';
import { CharacterStatus, settableCharacterStatuses } from './character-status';
import type { CharacterActions } from './use-character-actions';
import { useCharacterLabels } from './use-character-labels';

type CharacterMenuProps = {
  character: characterMenu_character$key;
  campaignId: string | null;
  actions: CharacterActions;
  buttonRef?: Ref<HTMLButtonElement>;
  onOpenDialog?: (dialog: CharacterDialog) => void;
};

export function CharacterMenu({
  character: characterRef,
  campaignId,
  actions,
  buttonRef,
  onOpenDialog,
}: CharacterMenuProps) {
  const { t } = useLingui();
  const { statusLabel, characterName } = useCharacterLabels();
  const [dialog, setDialog] = useState<CharacterDialog | null>(null);
  const openDialog = onOpenDialog ?? setDialog;
  const character = useFragment(
    graphql`
      fragment characterMenu_character on Character {
        id
        name
        status
        viewerCanEdit
        npcArticleId
        isCompanion
        companionArticleId
        npcReturnRequestedAt
        viewerCanMakeNpc
        viewerIsOwner
        viewerCanChangeOwner
        owner {
          userId
        }
        currentCampaign {
          campaignId
          name
          viewerCanOpen
        }
        ...characterDialogs_character
      }
    `,
    characterRef,
  );

  const { id, currentCampaign: campaign, viewerCanEdit, viewerIsOwner } = character;
  const status = character.status as CharacterStatus;
  const name = characterName(character.name);
  const ownerId = character.owner?.userId ?? null;
  const isFinished = status !== CharacterStatus.Draft;

  if (!viewerCanEdit && !isFinished) {
    return null;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton
            ref={buttonRef}
            label={t`Actions for ${name}`}
            icon={<EllipsisVertical aria-hidden />}
            tooltip={false}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {isFinished && viewerCanEdit && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger icon={<CircleDot aria-hidden />}>{t`Status`}</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  value={status}
                  onValueChange={(next) => void actions.changeStatus(id, name, status, next as CharacterStatus)}
                >
                  {settableCharacterStatuses.map((option) => (
                    <DropdownMenuRadioItem key={option} value={option}>
                      {statusLabel(option)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          {viewerCanEdit && (
            <DropdownMenuItem icon={<Image aria-hidden />} onSelect={() => openDialog(CharacterDialog.Images)}>
              {t`Name, avatar and cover…`}
            </DropdownMenuItem>
          )}
          {viewerCanEdit && character.viewerCanChangeOwner && (
            <DropdownMenuItem icon={<UserRoundCog aria-hidden />} onSelect={() => openDialog(CharacterDialog.Owner)}>
              {t`Change player…`}
            </DropdownMenuItem>
          )}
          {isFinished && viewerCanEdit && campaign && !character.npcArticleId && (
            <DropdownMenuItem icon={<Copy aria-hidden />} onSelect={() => openDialog(CharacterDialog.Transfer)}>
              {t`Copy to another campaign…`}
            </DropdownMenuItem>
          )}
          {character.viewerCanMakeNpc && (
            <DropdownMenuItem
              icon={<VenetianMask aria-hidden />}
              onSelect={() =>
                void (character.npcReturnRequestedAt
                  ? actions.withdrawNpcReturn(id, name)
                  : actions.returnToNpc(id, name, ownerId))
              }
            >
              {character.npcReturnRequestedAt ? t`Withdraw the request` : t`Make an NPC again`}
            </DropdownMenuItem>
          )}
          {character.companionArticleId && campaign && (
            <DropdownMenuItem asChild>
              <Link to={campaignNpcsPath(campaign.campaignId, character.companionArticleId)}>
                <BookOpen aria-hidden />
                {t`Open the article`}
              </Link>
            </DropdownMenuItem>
          )}
          {viewerCanEdit && campaign && ownerId && !character.isCompanion && (
            <DropdownMenuItem
              icon={<DoorOpen aria-hidden />}
              onSelect={() => void actions.leave(id, name, campaign, viewerIsOwner)}
            >
              {t`Take out of the campaign`}
            </DropdownMenuItem>
          )}
          {isFinished && viewerCanEdit && <DropdownMenuSeparator />}
          {isFinished && (
            <>
              <DropdownMenuItem asChild>
                <Link to={characterPrintPath(campaignId, id)}>
                  <Printer aria-hidden />
                  {t`Print character sheet`}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to={characterSpellsPrintPath(campaignId, id)}>
                  <Printer aria-hidden />
                  {t`Print spell cards`}
                </Link>
              </DropdownMenuItem>
            </>
          )}
          {viewerCanEdit && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                icon={<Trash2 aria-hidden />}
                destructive
                onSelect={() => void actions.remove(id, name)}
              >
                {t`Delete`}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {!onOpenDialog && (
        <CharacterDialogs character={character} dialog={dialog} actions={actions} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
