import { msg } from '@lingui/core/macro';
import { Bot } from 'lucide-react';

import type { SideTool } from '@lorewyrm/shared';

import { AgentPanel } from './agent-panel';

export const agentToolId = 'agent';

export const agentSideTool: SideTool = {
  id: agentToolId,
  icon: <Bot aria-hidden />,
  title: msg`Agent`,
  Content: AgentPanel,
  outlivesContext: true,
  // 660 px hold 80 columns of the terminal
  width: { storageKey: 'dm-tool-agent-panel-width', min: 340, initial: 660, max: 900 },
};
