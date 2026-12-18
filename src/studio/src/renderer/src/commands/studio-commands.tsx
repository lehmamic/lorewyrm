import { useLingui } from '@lingui/react/macro';
import { Bot } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';

import { toast } from '@dm-tool/design-system';
import { type AppCommand, AppCommandSection, settingsPath, useRegisterAppCommands } from '@dm-tool/shared';

import { agentSettingsExtension } from '../settings/agent-settings-extension';

export function StudioCommands() {
  const { t } = useLingui();
  const navigate = useNavigate();
  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'agent.ask',
        title: t`Ask agent`,
        section: AppCommandSection.Agent,
        icon: <Bot aria-hidden />,
        parameters: {
          type: 'object',
          properties: { prompt: { type: 'string', title: t`Question or task for the agent`, minLength: 1 } },
          required: ['prompt'],
        },
        isAvailable: true,
        run: async () => {
          await navigate(settingsPath(agentSettingsExtension.id));
          toast({
            title: t`The agent is not available yet`,
            description: t`Your question was not sent.`,
          });
        },
      },
    ],
    [navigate, t],
  );
  useRegisterAppCommands(commands);

  return null;
}
