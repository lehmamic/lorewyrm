import { useLingui } from '@lingui/react/macro';
import { Bot } from 'lucide-react';

import { IconButton } from '@lorewyrm/design-system';

import { agentPanelId } from './agent-panel-id';
import { useAgentState, useAgentStore } from './agent-store-context';

export function AgentToggle() {
  const { t } = useLingui();
  const store = useAgentStore();
  const { isOpen } = useAgentState();

  return (
    <IconButton
      label={isOpen ? t`Close agent` : t`Open agent`}
      icon={<Bot aria-hidden />}
      aria-expanded={isOpen}
      aria-controls={isOpen ? agentPanelId : undefined}
      onClick={() => store.setOpen(!isOpen)}
    />
  );
}
