import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';

import { ThemeProvider, Toaster } from '@lorewyrm/design-system';
import { AppCommandsProvider, Locale, LocaleProvider, PlatformProvider, type SideTool } from '@lorewyrm/shared';
import { SideToolsProvider } from '@lorewyrm/shared/testing';

import {
  type AgentEvent,
  agentIds,
  type AgentSession,
  AgentState,
  type AgentsView,
  type AgentView,
  type StudioAgentsApi,
} from '../../../preload/agent-api';
import type { StudioApi } from '../../../preload/studio-api';
import { agentSideTool } from '../agent/agent-side-tool';
import { AgentStore } from '../agent/agent-store';
import { AgentStoreContext } from '../agent/agent-store-context';
import { createStudioPlatform } from '../platform/create-studio-platform';

const labels = { claude: 'Claude', codex: 'Codex', antigravity: 'Gemini' };
const programs = { claude: 'Claude Code', codex: 'Codex', antigravity: 'Antigravity' };

export function agentView(id: AgentView['id'], changes: Partial<AgentView> = {}): AgentView {
  return {
    id,
    label: labels[id],
    program: programs[id],
    state: AgentState.Missing,
    minimumVersion: '1.0.0',
    isLoginUnknown: false,
    installSource: 'example.com',
    installCommand: `install ${id}`,
    updateCommand: `${id} update`,
    canUpdateInApp: true,
    hasUsage: false,
    canWorkWithoutFiles: true,
    canMakeImages: false,
    models: [{ id: 'sonnet', label: 'Sonnet' }],
    efforts: [],
    settings: { id, isEnabled: true, files: 'off', hasWeb: false },
    ...changes,
  };
}

export const readyClaude = agentView('claude', {
  state: AgentState.Ready,
  version: '2.1.353',
  path: '/opt/claude',
  account: 'mira@example.com',
  efforts: ['low', 'normal', 'high'],
});

export function agentsView(changes: Partial<AgentsView> = {}): AgentsView {
  const agents = agentIds.map((id) => (id === 'claude' ? readyClaude : agentView(id)));
  return { agents, defaultId: 'claude', imageAgentId: null, job: null, ...changes };
}

export const agentSession = (changes: Partial<AgentSession> = {}): AgentSession => ({
  id: 's1',
  agentId: 'claude',
  title: 'Ember Coast',
  campaignId: 'c1',
  worldId: null,
  access: { files: 'off', hasWeb: false },
  isRunning: true,
  run: 1,
  ...changes,
});

export function fakeApi(view = agentsView(), sessions: AgentSession[] = []) {
  const listeners = new Set<(event: AgentEvent) => void>();
  const done = () => vi.fn(() => Promise.resolve());
  const api = {
    view: vi.fn(() => Promise.resolve(view)),
    check: vi.fn(() => Promise.resolve(view)),
    install: done(),
    update: done(),
    login: done(),
    sendLoginCode: vi.fn(() => Promise.resolve(true)),
    openLoginPage: done(),
    cancelSetup: done(),
    saveSettings: vi.fn(() => Promise.resolve(view)),
    test: vi.fn(() => Promise.resolve({ failure: null, durationMs: 1_500 })),
    usage: vi.fn(() => Promise.resolve([])),
    sessions: {
      list: vi.fn(() => Promise.resolve(sessions)),
      start: vi.fn(() => Promise.resolve({ session: agentSession(), failure: null })),
      resume: vi.fn(() => Promise.resolve({ session: agentSession({ run: 2 }), failure: null })),
      write: done(),
      insertContext: done(),
      resize: done(),
      close: done(),
      remove: done(),
      restore: done(),
      output: vi.fn(() => Promise.resolve({ data: '', end: 0 })),
    },
    jobs: {
      run: vi.fn(() => Promise.resolve({ text: '**Done**', failure: null })),
      makeImage: vi.fn(() => Promise.resolve({ image: new Uint8Array([1]), failure: null })),
      cancel: done(),
    },
    onEvent: vi.fn((listener: (event: AgentEvent) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }),
  } satisfies StudioAgentsApi;
  return { api, emit: (event: AgentEvent) => listeners.forEach((listener) => listener(event)) };
}

const agentOnly: readonly SideTool[] = [agentSideTool];

const testPlatform = createStudioPlatform({} as StudioApi);

const paths = [
  '/campaigns/:campaignId',
  '/campaigns/:campaignId/sessions/:sessionId',
  '/campaigns/:campaignId/articles/:articleId',
  '*',
];

export function renderAgent(
  element: ReactNode,
  {
    api = fakeApi().api,
    path = '/campaigns/c1',
    store = new AgentStore(api),
    platform = testPlatform,
    sideTools = agentOnly,
  } = {},
) {
  const router = createMemoryRouter(
    paths.map((route) => ({
      path: route,
      element: (
        <AppCommandsProvider>
          <SideToolsProvider tools={sideTools}>{element}</SideToolsProvider>
        </AppCommandsProvider>
      ),
    })),
    { initialEntries: [path] },
  );
  const result = render(
    <PlatformProvider platform={platform}>
      <ThemeProvider>
        <LocaleProvider initial={Locale.English}>
          <AgentStoreContext value={store}>
            <RouterProvider router={router} />
          </AgentStoreContext>
          <Toaster regionLabel="Notifications" closeLabel="Dismiss" />
        </LocaleProvider>
      </ThemeProvider>
    </PlatformProvider>,
  );
  return { ...result, store, api, router };
}
