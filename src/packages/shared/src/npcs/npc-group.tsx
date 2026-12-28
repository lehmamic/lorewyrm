import { useLingui } from '@lingui/react/macro';
import { UserRoundPlus, VenetianMask } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';

import { Button, ControlSize, Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import type { ArticleData } from '../articles/article-data';
import { useCharacterActions } from '../characters/use-character-actions';
import { useCharacterLabels } from '../characters/use-character-labels';
import { usePersonName } from '../members/use-person-name';
import { characterPath } from '../routing/app-path';
import { NpcControl } from './npc.styled';
import { NpcGroupDialog } from './npc-group-dialog';
import { NpcSectionBlock } from './npc-section-block';

export type NpcGroupProps = { campaignId: string; article: ArticleData; onChanged: () => void };

export function NpcGroup({ campaignId, article, onChanged }: NpcGroupProps) {
  const { t } = useLingui();
  const personName = usePersonName();
  const { characterName } = useCharacterLabels();
  const actions = useCharacterActions({ onChanged });
  const [isAdding, setIsAdding] = useState(false);
  const hasJoined = useRef(false);
  const open = useCallback(() => setIsAdding(true), []);
  const { companion, viewerCanEdit } = article;

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'npc.add-to-group',
        title: t`Add to the group…`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <UserRoundPlus aria-hidden />,
        parameters: noParameters,
        isAvailable: viewerCanEdit && !companion,
        run: open,
      },
    ],
    [companion, open, t, viewerCanEdit],
  );
  useRegisterAppCommands(commands);

  if (!companion) {
    return (
      viewerCanEdit && (
        <NpcSectionBlock title={t`Group`} level={3} isCompact>
          <NpcControl>
            <Button size={ControlSize.Small} iconStart={<UserRoundPlus aria-hidden />} onClick={open}>
              {t`Add to the group…`}
            </Button>
          </NpcControl>
          {isAdding && (
            <NpcGroupDialog
              campaignId={campaignId}
              article={article}
              isProcessing={actions.isAddingToGroup}
              onAdd={(ownerId) =>
                void actions.addToGroup(article.id, article.name, ownerId).then((isAdded) => {
                  if (isAdded) {
                    hasJoined.current = true;
                    setIsAdding(false);
                  }
                })
              }
              onClose={() => setIsAdding(false)}
            />
          )}
        </NpcSectionBlock>
      )
    );
  }

  // The button under the focus goes away once the character is in the group
  const takeFocus = (link: HTMLAnchorElement | null) => {
    if (link && hasJoined.current) {
      hasJoined.current = false;
      link.focus();
    }
  };
  const { id, owner, viewerIsOwner, viewerCanMakeNpc, npcReturnRequestedAt } = companion;
  const name = characterName(companion.name);
  const player = owner ? personName(owner) : '';

  return (
    <NpcSectionBlock title={t`Group`} level={3} isCompact>
      <Text>
        <Link ref={takeFocus} to={characterPath(campaignId, id)}>
          {name}
        </Link>
      </Text>
      <Text size={TextSize.Small} color={TextColor.Muted}>
        {viewerIsOwner
          ? t`Your character`
          : npcReturnRequestedAt
            ? t`Waiting for ${player} to agree`
            : player
              ? t`Accompanies the group, played by ${player}`
              : t`Accompanies the group`}
      </Text>
      {viewerCanMakeNpc && (
        <NpcControl>
          <Button
            size={ControlSize.Small}
            iconStart={<VenetianMask aria-hidden />}
            disabled={actions.isChangingNpcReturn}
            onClick={() =>
              void (npcReturnRequestedAt
                ? actions.withdrawNpcReturn(id, name)
                : actions.returnToNpc(id, name, owner?.userId ?? null))
            }
          >
            {npcReturnRequestedAt ? t`Withdraw the request` : t`Make an NPC again`}
          </Button>
        </NpcControl>
      )}
    </NpcSectionBlock>
  );
}
