import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { SettingsSection, SettingsSectionBody, Spinner, toast, Tone } from '@lorewyrm/design-system';
import { optionalParameter, UrlHistory, type UrlSchema, useUrlState } from '@lorewyrm/shared';

import type { AgentSettings as SavedAgent } from '../../../preload/agent-api';
import { useAgentState, useAgentStore } from '../agent/agent-store-context';
import { AgentDetails } from './agent-details';
import { AgentList } from './agent-list';

const agentSchema: UrlSchema<{ agent: string | null }> = { agent: optionalParameter('agent') };

export function AgentSettings() {
  const { t } = useLingui();
  const store = useAgentStore();
  const { view } = useAgentState();
  const [{ agent: pickedId }, change] = useUrlState(agentSchema);
  const detailsId = useId();
  const defaultId = view?.defaultId ?? view?.agents[0]?.id;
  const selected = view?.agents.find(({ id }) => id === pickedId) ?? view?.agents.find(({ id }) => id === defaultId);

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
    // Why: saving can change the default agent, and the selection must not jump with it.
    change({ agent: selected?.id ?? null }, { history: UrlHistory.Replace });
    store.saveSettings(settings).catch(() => toast({ title: t`The settings could not be saved`, tone: Tone.Danger }));
  }

  return (
    <>
      <SettingsSection
        title={t`Agent`}
        description={t`The Studio works with the agents on this computer and with your own accounts. The first one that is switched on and ready is used.`}
      >
        <AgentList
          view={view}
          selectedId={selected.id}
          detailsId={detailsId}
          onSelect={(id) => change({ agent: id === defaultId ? null : id })}
          onSave={save}
        />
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
