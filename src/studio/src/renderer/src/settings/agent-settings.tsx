import { useLingui } from '@lingui/react/macro';
import { Bot } from 'lucide-react';

import { EmptyState, SettingsSection } from '@dm-tool/design-system';

export function AgentSettings() {
  const { t } = useLingui();

  return (
    <SettingsSection title={t`Agent`} description={t`Settings for the local agent on this computer.`}>
      <EmptyState
        icon={<Bot />}
        title={t`Agent settings come with the local agent`}
        description={t`You will choose the agent, the model and its tools here.`}
      />
    </SettingsSection>
  );
}
