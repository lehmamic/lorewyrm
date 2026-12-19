import { Trans } from '@lingui/react/macro';
import { Bot } from 'lucide-react';

import type { SettingsExtension } from '@dm-tool/shared';

import { AgentSettings } from './agent-settings';
import { agentSettingsId } from './agent-settings-id';

export const agentSettingsExtension: SettingsExtension = {
  id: agentSettingsId,
  label: <Trans>Agent</Trans>,
  icon: <Bot aria-hidden />,
  element: <AgentSettings />,
};
