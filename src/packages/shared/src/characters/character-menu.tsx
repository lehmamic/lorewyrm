import { useLingui } from '@lingui/react/macro';
import { CircleDot, Copy, DoorOpen, EllipsisVertical, Image, Printer, Trash2, UserRoundCog } from 'lucide-react';
import { useRef, useState } from 'react';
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

import { characterPrintPath, characterSpellsPrintPath } from '../routing/app-path';
import type { characterMenu_character$key } from './__generated__/characterMenu_character.graphql';
import { ChangeOwnerDialog } from './change-owner-dialog';
import { CharacterImagesDialog } from './character-images-dialog';
import { CharacterStatus, settableCharacterStatuses } from './character-status';
import { TransferCharacterDialog } from './transfer-character-dialog';
import type { CharacterActions } from './use-character-actions';
import { useCharacterLabels } from './use-character-labels';

const MenuDialog = {
  Transfer: 'transfer' as MenuDialog,
  Owner: 'owner' as MenuDialog,
  Images: 'images' as MenuDialog,
};
type MenuDialog = 'transfer' | 'owner' | 'images';

type CharacterMenuProps = {
  character: characterMenu_character$key;
  campaignId: string | null;
  actions: CharacterActions;
  onEditImages?: (opener: HTMLElement | null) => void;
};

export function CharacterMenu({ character: characterRef, campaignId, actions, onEditImages }: CharacterMenuProps) {
  const { t } = useLingui();
  const { statusLabel, characterName } = useCharacterLabels();
  const [dialog, setDialog] = useState<MenuDialog | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const character = useFragment(
    graphql`
      fragment characterMenu_character on Character {
        id
        name
        status
        viewerCanEdit
        npcArticleId
        viewerIsOwner
        viewerCanChangeOwner
        ruleSystem {
          id
        }
        owner {
          userId
        }
        currentCampaign {
          campaignId
          name
          viewerCanOpen
        }
        ...characterImagesDialog_character
      }
    `,
    characterRef,
  );

  const { id, currentCampaign: campaign, viewerCanEdit, viewerIsOwner } = character;
  const status = character.status as CharacterStatus;
  const name = characterName(character.name);
  const ownerId = character.owner?.userId ?? null;
  const isFinished = status !== CharacterStatus.Draft;
  const close = () => setDialog(null);

  if (!viewerCanEdit && !isFinished) {
    return null;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton
            ref={trigger}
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
            <DropdownMenuItem
              icon={<Image aria-hidden />}
              onSelect={() => (onEditImages ? onEditImages(trigger.current) : setDialog(MenuDialog.Images))}
            >
              {t`Name, avatar and cover…`}
            </DropdownMenuItem>
          )}
          {viewerCanEdit && character.viewerCanChangeOwner && (
            <DropdownMenuItem icon={<UserRoundCog aria-hidden />} onSelect={() => setDialog(MenuDialog.Owner)}>
              {t`Change player…`}
            </DropdownMenuItem>
          )}
          {isFinished && viewerCanEdit && campaign && !character.npcArticleId && (
            <DropdownMenuItem icon={<Copy aria-hidden />} onSelect={() => setDialog(MenuDialog.Transfer)}>
              {t`Copy to another campaign…`}
            </DropdownMenuItem>
          )}
          {viewerCanEdit && campaign && ownerId && (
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
      {dialog === MenuDialog.Images && <CharacterImagesDialog character={character} onClose={close} />}
      {dialog === MenuDialog.Transfer && campaign && (
        <TransferCharacterDialog
          character={{
            name,
            ruleSystemId: character.ruleSystem.id,
            campaignId: campaign.campaignId,
            ownerId,
            viewerIsOwner,
          }}
          isProcessing={actions.isTransferring}
          onTransfer={(target) => void actions.transfer(id, name, target).then((isDone) => isDone && close())}
          onClose={close}
        />
      )}
      {dialog === MenuDialog.Owner && campaign && (
        <ChangeOwnerDialog
          name={name}
          campaignId={campaign.campaignId}
          ownerId={ownerId}
          isProcessing={actions.isChangingOwner}
          onChange={(next) => {
            if (next === ownerId) {
              close();
              return;
            }
            void actions.changeOwner(id, name, ownerId, next).then((isDone) => isDone && close());
          }}
          onClose={close}
        />
      )}
    </>
  );
}
