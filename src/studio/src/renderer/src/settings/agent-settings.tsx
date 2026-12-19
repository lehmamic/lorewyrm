import { useLingui } from '@lingui/react/macro';
import { useId, useState } from 'react';

import { SettingsSection, SettingsSectionBody, Spinner, toast, Tone } from '@dm-tool/design-system';

import type { AgentId, AgentSettings as SavedAgent } from '../../../preload/agent-api';
import { useAgentState, useAgentStore } from '../agent/agent-store-context';
import { AgentDetails } from './agent-details';
import { AgentList } from './agent-list';

export function AgentSettings() {
  const { t } = useLingui();
  const store = useAgentStore();
  const { view } = useAgentState();
  const [pickedId, setPickedId] = useState<AgentId | null>(null);
  const detailsId = useId();
  const selectedId = pickedId ?? view?.defaultId ?? view?.agents[0]?.id;
  const selected = view?.agents.find(({ id }) => id === selectedId);

  if (!view || !selected) {
    return (
      <SettingsSection title={t`Agent`}>
        <SettingsSectionBody>
          <Spinner label={t`Loading`} />
        </SettingsSectionBody>
      </SettingsSection>
    );
  }

  function save(settings: SavedAgent[]) {
    setPickedId(selected?.id ?? null);
    store.saveSettings(settings).catch(() => toast({ title: t`The settings could not be saved`, tone: Tone.Danger }));
  }

  return (
    <>
      <SettingsSection
        title={t`Agent`}
        description={t`The Studio works with the agents on this computer and with your own accounts. The first one that is switched on and ready is used.`}
      >
        <AgentList view={view} selectedId={selected.id} detailsId={detailsId} onSelect={setPickedId} onSave={save} />
      </SettingsSection>
      <AgentDetails
        key={selected.id}
        id={detailsId}
        agent={selected}
        job={view.job}
        onChange={(settings) =>
          save(view.agents.map((agent) => (agent.id === settings.id ? settings : agent.settings)))
        }
      />
    </>
  );
}
