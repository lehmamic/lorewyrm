import { useLingui } from '@lingui/react/macro';
import { Play, Square, Trash2 } from 'lucide-react';

import { Button, ControlSize, IconButton } from '@dm-tool/design-system';
import { useLocale, useUndoToast } from '@dm-tool/shared';

import { AgentAccess, type AgentSession } from '../../../preload/agent-api';
import { SessionBar, SessionHint } from './agent-panel.styled';
import { useAgentState, useAgentStore } from './agent-store-context';
import { TerminalView } from './terminal-view';

export type AgentSessionViewProps = { session: AgentSession; title: string; onLeave: () => void };

export function AgentSessionView({ session, title, onLeave }: AgentSessionViewProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const store = useAgentStore();
  const { isStarting } = useAgentState();
  const showUndo = useUndoToast();
  const { id, run, isRunning, access } = session;

  function hint() {
    if (!isRunning) {
      return t`This session has ended.`;
    }
    if (run === 1) {
      return t`The folder belongs to this session alone, so you can trust it. F6 leaves the terminal.`;
    }
    return access === AgentAccess.Files
      ? t`F6 leaves the terminal.`
      : t`The agent has no access to your files. F6 leaves the terminal.`;
  }

  async function remove() {
    await store.api.sessions.remove(id);
    showUndo({ title: t`Session removed`, onUndo: () => void store.api.sessions.restore(id) });
  }

  return (
    <>
      {run > 0 && (
        <TerminalView key={run} session={session} label={t`Terminal of the session ${title}`} onLeave={onLeave} />
      )}
      <SessionBar>
        <SessionHint role="status">{hint()}</SessionHint>
        {isRunning ? (
          <Button
            size={ControlSize.Small}
            iconStart={<Square aria-hidden />}
            onClick={() => void store.api.sessions.close(id)}
          >
            {t`End`}
          </Button>
        ) : (
          <Button
            size={ControlSize.Small}
            iconStart={<Play aria-hidden />}
            isLoading={isStarting}
            onClick={() => void store.resume(id, locale)}
          >
            {t`Resume`}
          </Button>
        )}
        <IconButton
          label={t`Remove session`}
          icon={<Trash2 aria-hidden />}
          size={ControlSize.Small}
          onClick={() => void remove()}
        />
      </SessionBar>
    </>
  );
}
