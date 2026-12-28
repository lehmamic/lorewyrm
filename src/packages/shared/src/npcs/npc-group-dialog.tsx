import { useLingui } from '@lingui/react/macro';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link } from 'react-router';

import { Alert, Button, ButtonVariant, DialogBody, Tone } from '@lorewyrm/design-system';

import type { ArticleData } from '../articles/article-data';
import { CharacterStatus } from '../characters/character-status';
import { ChoiceDialog, ChoiceFields } from '../characters/choice-dialog';
import { noPlayer, usePlayerOptions } from '../characters/use-player-options';
import { characterWorkflowPath } from '../routing/app-path';
import { RulesBoundary } from '../rule-engine/rules-boundary';
import type { npcGroupDialogQuery } from './__generated__/npcGroupDialogQuery.graphql';
import { NpcCharacterStart } from './npc-character-start';

type NpcGroupDialogProps = {
  campaignId: string;
  article: ArticleData;
  isProcessing: boolean;
  onAdd: (ownerId: string | null) => void;
  onClose: () => void;
};

function PlayerChoice({ campaignId, isProcessing, onAdd, onClose }: Omit<NpcGroupDialogProps, 'article'>) {
  const { t } = useLingui();

  return (
    <ChoiceFields
      label={t`Player`}
      options={usePlayerOptions(campaignId)}
      initialValue={noPlayer}
      hintOf={(value) =>
        value === noPlayer
          ? t`Only the game masters see this character until you give it to a player.`
          : t`The player sees the whole character sheet with its notes. It becomes an NPC again only when the player agrees.`
      }
      emptyText={t`This campaign has no members.`}
      submitLabel={t`Add to the group`}
      isProcessing={isProcessing}
      onSubmit={(value) => onAdd(value === noPlayer ? null : value)}
      onClose={onClose}
    />
  );
}

function MissingCharacter({ campaignId, article }: Pick<NpcGroupDialogProps, 'campaignId' | 'article'>) {
  const { t } = useLingui();
  const { campaign } = useLazyLoadQuery<npcGroupDialogQuery>(
    graphql`
      query npcGroupDialogQuery($id: ID!) {
        campaign(id: $id) {
          id
          rulePlugin {
            ...rulesBoundary_plugin
          }
          rulePluginNeedsClientUpdate
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-or-network' },
  );

  return (
    <DialogBody>
      <Alert
        tone={Tone.Info}
        title={t`This NPC has no character yet`}
        description={
          article.npc?.statblock
            ? t`Only a character has a level, equipment and a player. Create one first, it takes the place of the stat block.`
            : t`Only a character has a level, equipment and a player. Create one first.`
        }
      />
      <RulesBoundary plugin={campaign?.rulePlugin} needsClientUpdate={campaign?.rulePluginNeedsClientUpdate ?? false}>
        {({ pack }) => <NpcCharacterStart campaignId={campaignId} articleId={article.id} pack={pack} />}
      </RulesBoundary>
    </DialogBody>
  );
}

export function NpcGroupDialog({ article, ...props }: NpcGroupDialogProps) {
  const { t } = useLingui();
  const character = article.npc?.statblock?.character;
  const { campaignId } = props;

  return (
    <ChoiceDialog
      title={t`Add ${article.name} to the group`}
      description={t`The character stays the same and moves to the characters. This article and its secrets stay with you.`}
      onClose={props.onClose}
    >
      {!character ? (
        <MissingCharacter campaignId={campaignId} article={article} />
      ) : (character.status as CharacterStatus) === CharacterStatus.Draft ? (
        <DialogBody>
          <Alert
            tone={Tone.Info}
            title={t`This character is not finished yet`}
            description={t`Finish it first, then it can join the group.`}
            action={
              <Button asChild variant={ButtonVariant.Primary}>
                <Link to={characterWorkflowPath(campaignId, character.id)}>{t`Continue`}</Link>
              </Button>
            }
          />
        </DialogBody>
      ) : (
        <PlayerChoice {...props} />
      )}
    </ChoiceDialog>
  );
}
