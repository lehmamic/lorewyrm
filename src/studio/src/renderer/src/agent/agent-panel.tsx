import { useLingui } from '@lingui/react/macro';
import { Bot, CornerDownLeft, Plus, Settings, X } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router';

import {
  Alert,
  AppShellAside,
  Button,
  ButtonVariant,
  ControlSize,
  EmptyState,
  IconButton,
  StatusDot,
  Tabs,
  TabsTrigger,
  Tone,
} from '@lorewyrm/design-system';
import { settingsPath, useCurrentView, useLocale } from '@lorewyrm/shared';

import type { AgentSession } from '../../../preload/agent-api';
import { agentSettingsId } from '../settings/agent-settings-id';
import { AgentJobResult } from './agent-job-result';
import {
  ContextRow,
  ContextText,
  PanelAgent,
  PanelEmpty,
  PanelHeader,
  PanelNotice,
  PanelTabsRoot,
  PanelTitle,
  SessionContent,
  SessionTabs,
} from './agent-panel.styled';
import { agentPanelId } from './agent-panel-id';
import { AgentSessionView } from './agent-session-view';
import { isSessionOf, panelLimits } from './agent-store';
import { useAgentState, useAgentStore } from './agent-store-context';
import { jobsFor, useFailureText, useJobText, useViewText } from './use-agent-texts';

function OpenAgentPanel() {
  const { t } = useLingui();
  const { locale } = useLocale();
  const store = useAgentStore();
  const { view, sessions, selectedId, width, isStarting, failure, job } = useAgentState();
  const current = useCurrentView();
  const jobText = useJobText();
  const viewText = useViewText();
  const failureText = useFailureText();
  const closeButton = useRef<HTMLButtonElement>(null);

  const agent = view?.agents.find(({ id }) => id === view.defaultId);
  const visible = sessions.filter((session) => session.isRunning || isSessionOf(session, current));
  const selected = visible.find(({ id }) => id === selectedId) ?? visible[0];
  const titleOf = ({ title, agentId }: AgentSession) =>
    title || (view?.agents.find(({ id }) => id === agentId)?.label ?? t`Session`);
  const settingsLink = settingsPath(agentSettingsId);

  const startButton = (
    <Button
      variant={ButtonVariant.Primary}
      iconStart={<Plus aria-hidden />}
      isLoading={isStarting}
      onClick={() => void store.start(current, locale)}
    >
      {t`Start session`}
    </Button>
  );

  return (
    <AppShellAside
      id={agentPanelId}
      label={t`Agent`}
      resizeLabel={t`Width of the agent panel`}
      width={width}
      minWidth={panelLimits.min}
      maxWidth={panelLimits.max}
      onWidthChange={(next) => store.setWidth(next)}
    >
      <PanelHeader>
        <PanelTitle>{t`Agent`}</PanelTitle>
        <PanelAgent>{agent?.label}</PanelAgent>
        {agent && visible.length > 0 && (
          <IconButton
            label={t`Start session`}
            icon={<Plus aria-hidden />}
            size={ControlSize.Small}
            disabled={isStarting}
            onClick={() => void store.start(current, locale)}
          />
        )}
        <Button asChild variant={ButtonVariant.Ghost} size={ControlSize.Small}>
          <Link to={settingsLink} aria-label={t`Agent settings`}>
            <Settings aria-hidden />
          </Link>
        </Button>
        <IconButton
          ref={closeButton}
          label={t`Close agent`}
          icon={<X aria-hidden />}
          size={ControlSize.Small}
          onClick={() => store.setOpen(false)}
        />
      </PanelHeader>

      <ContextRow>
        <ContextText title={viewText(current)}>{viewText(current)}</ContextText>
        {selected?.isRunning && (
          <Button
            size={ControlSize.Small}
            iconStart={<CornerDownLeft aria-hidden />}
            onClick={() => void store.api.sessions.insertContext(selected.id, current)}
          >
            {t`Insert into the terminal`}
          </Button>
        )}
        {agent &&
          jobsFor(current).map((kind) => (
            <Button
              key={kind}
              size={ControlSize.Small}
              disabled={job !== null && !job.result}
              onClick={() => void store.runJob(kind, current, locale)}
            >
              {jobText(kind)}
            </Button>
          ))}
      </ContextRow>

      {failure && (
        <PanelNotice>
          <Alert
            tone={Tone.Warning}
            description={failureText(failure)}
            action={
              <IconButton
                label={t`Dismiss`}
                icon={<X aria-hidden />}
                size={ControlSize.Small}
                onClick={() => store.dismissFailure()}
              />
            }
          />
        </PanelNotice>
      )}
      {job && <AgentJobResult job={job} />}

      {selected ? (
        <PanelTabsRoot>
          <Tabs size={ControlSize.Small} value={selected.id} onValueChange={(id) => store.select(id)}>
            <SessionTabs aria-label={t`Sessions`}>
              {visible.map((session) => (
                <TabsTrigger
                  key={session.id}
                  value={session.id}
                  icon={
                    <StatusDot
                      tone={session.isRunning ? Tone.Success : Tone.Neutral}
                      label={session.isRunning ? t`Running` : t`Ended`}
                    />
                  }
                >
                  {titleOf(session)}
                </TabsTrigger>
              ))}
            </SessionTabs>
            {visible.map((session) => (
              <SessionContent key={session.id} value={session.id}>
                <AgentSessionView
                  session={session}
                  title={titleOf(session)}
                  onLeave={() => closeButton.current?.focus()}
                />
              </SessionContent>
            ))}
          </Tabs>
        </PanelTabsRoot>
      ) : (
        <PanelEmpty>
          {view && !agent ? (
            <EmptyState
              icon={<Bot />}
              title={t`No agent is ready`}
              description={t`The Studio works with Claude Code, Codex or Antigravity on this computer. Install one and log in with your own account.`}
              action={
                <Button asChild variant={ButtonVariant.Primary}>
                  <Link to={settingsLink}>{t`Set up an agent`}</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<Bot />}
              title={t`Work on this page with the agent`}
              description={t`A session opens as a terminal. The agent knows this page and sees the same data as you.`}
              action={view && startButton}
            />
          )}
        </PanelEmpty>
      )}
    </AppShellAside>
  );
}

export function AgentPanel() {
  const { isOpen } = useAgentState();

  return isOpen && <OpenAgentPanel />;
}
