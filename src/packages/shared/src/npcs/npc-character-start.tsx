import { useLingui } from '@lingui/react/macro';
import { UserRoundPlus } from 'lucide-react';
import { useNavigate } from 'react-router';

import { Button, ControlSize } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { useStartNpcCharacterMutation } from '../characters/use-start-npc-character-mutation';
import { useErrorToast } from '../feedback/use-error-toast';
import { characterWorkflowPath } from '../routing/app-path';
import { NpcControl } from './npc.styled';

export type NpcCharacterStartProps = { campaignId: string; articleId: string; pack: PluginPack };

export function NpcCharacterStart({ campaignId, articleId, pack }: NpcCharacterStartProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const { execute, isProcessing } = useStartNpcCharacterMutation();
  const canCreate = pack.workflows?.some(({ kind }) => kind === 'create') ?? false;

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

  if (!canCreate) {
    return null;
  }

  return (
    <NpcControl>
      <Button
        size={ControlSize.Small}
        iconStart={<UserRoundPlus aria-hidden />}
        disabled={isProcessing}
        onClick={() => void start()}
      >
        {t`Create character sheet`}
      </Button>
    </NpcControl>
  );
}
