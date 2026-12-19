import { useLingui } from '@lingui/react/macro';
import { UserRoundPlus } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useNavigate } from 'react-router';

import { Button, ControlSize, Text, TextColor } from '@dm-tool/design-system';

import { useStartNpcCharacterMutation } from '../characters/use-start-npc-character-mutation';
import { useErrorToast } from '../feedback/use-error-toast';
import { characterWorkflowPath } from '../routing/app-path';
import { RulesLoadError } from '../rule-engine/rules-load-error';
import { useRulePack, useRulePackFailure } from '../rule-engine/use-rule-pack';
import type { npcCharacterStartQuery } from './__generated__/npcCharacterStartQuery.graphql';
import { NpcControl } from './npc.styled';

export function NpcCharacterStart({ campaignId, articleId }: { campaignId: string; articleId: string }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const { execute, isProcessing } = useStartNpcCharacterMutation();
  const { campaign } = useLazyLoadQuery<npcCharacterStartQuery>(
    graphql`
      query npcCharacterStartQuery($id: ID!) {
        campaign(id: $id) {
          id
          rulePlugin {
            ...useRulePack_plugin
          }
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-or-network' },
  );
  const pack = useRulePack(campaign?.rulePlugin);
  const { hasFailed, retry } = useRulePackFailure(campaign?.rulePlugin);
  const canCreate = pack?.workflows?.some(({ kind }) => kind === 'create') ?? false;

  const start = async () => {
    try {
      const { startNpcCharacter } = await execute({ input: { articleId } });
      if (startNpcCharacter.character) {
        void navigate(characterWorkflowPath(campaignId, startNpcCharacter.character.id));
      }
    } catch (error) {
      showError(error);
    }
  };

  return (
    <NpcControl>
      <Text color={TextColor.Muted}>
        {canCreate
          ? t`Choose a stat block when you edit the article, or build a full character.`
          : t`Choose a stat block when you edit the article.`}
      </Text>
      {hasFailed && <RulesLoadError onRetry={retry} />}
      {canCreate && (
        <Button
          size={ControlSize.Small}
          iconStart={<UserRoundPlus aria-hidden />}
          disabled={isProcessing}
          onClick={() => void start()}
        >
          {t`Create character sheet`}
        </Button>
      )}
    </NpcControl>
  );
}
