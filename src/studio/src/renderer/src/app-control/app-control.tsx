import { useLingui } from '@lingui/react/macro';
import { useEffect, useEffectEvent, useSyncExternalStore } from 'react';

import { ActivityPill } from '@lorewyrm/design-system';
import {
  type AppCommand,
  AppCommandEffect,
  AppCommandSection,
  createAppSteering,
  isInSideTool,
  sideToolButtonId,
  useAppCommands,
  useAppSteeringView,
} from '@lorewyrm/shared';

import type { AppControlAction, StudioAppControlApi } from '../../../preload/app-control-api';
import { agentToolId } from '../agent/agent-side-tool';
import { useAgentStore } from '../agent/agent-store-context';

const settleDelay = 300;

const isForAgent = ({ effect, section }: AppCommand) =>
  effect !== AppCommandEffect.Change && section !== AppCommandSection.Agent;

const isAgentPanel = (element: Element) =>
  isInSideTool(element, agentToolId) || element.closest(`#${sideToolButtonId(agentToolId)}`) !== null;

export function AppControl({ api }: { api: StudioAppControlApi }) {
  const { t } = useLingui();
  const { steering } = useAgentStore();
  const { action } = useSyncExternalStore(steering.subscribe, steering.snapshot);
  const appCommands = useAppCommands();
  const currentView = useAppSteeringView();
  const view = useEffectEvent(() => currentView());

  useEffect(() => steering.watch(window, isAgentPanel), [steering]);

  useEffect(() => {
    const app = createAppSteering({ appCommands, view: () => view(), allows: isForAgent });

    const perform = (sessionId: string, request: AppControlAction): unknown => {
      switch (request.kind) {
        case 'view':
          return app.view();
        case 'list':
          return app.list();
        case 'search':
          return app.search(request.text, request.commandId);
        case 'run': {
          const { commandId, parameters } = request;
          const title = app.list().find(({ id }) => id === commandId)?.title ?? commandId;
          return steering.run(sessionId, title, async () => {
            await app.run(commandId, parameters);
            await new Promise((resolve) => setTimeout(resolve, settleDelay));
            return app.view();
          });
        }
      }
    };

    return api.onRequest(({ id, sessionId, action: request }) => {
      void Promise.resolve()
        .then(() => perform(sessionId, request))
        .then(
          (result) => api.answer({ id, result, error: null }),
          (error: unknown) =>
            api.answer({ id, error: error instanceof Error ? error.message : 'The app could not do this.' }),
        );
    });
  }, [api, appCommands, steering]);

  return <ActivityPill label={action === null ? null : t`Agent: ${action}`} hint={t`Click or type to stop`} />;
}
