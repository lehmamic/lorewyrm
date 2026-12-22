import { join } from 'node:path';

import { expect, it, vi } from 'vitest';

import type { SetupJob } from '../../preload/agent-api';
import { StudioAgents } from './studio-agents';
import { temporaryFolder } from './test-dependencies';

async function createAgents() {
  const root = await temporaryFolder();
  const agents = new StudioAgents({
    folder: join(root, 'agents'),
    home: root,
    workspace: join(root, 'workspace'),
    skills: join(root, 'skills'),
    apiUrl: 'http://127.0.0.1:9',
    searchPath: root,
    accessToken: () => Promise.resolve(null),
    currentUser: () => Promise.resolve(null),
    executeGraphQL: () => Promise.resolve(null),
    openExternally: vi.fn(),
    askApp: vi.fn(),
    emit: vi.fn(),
  });
  await agents.whenReady();
  await agents.setups.check();
  return agents;
}

const setupJob = (isRunning: boolean): SetupJob => ({
  kind: 'login',
  agentId: 'codex',
  isRunning,
  output: '',
  hasLoginPage: false,
  isCodeWanted: false,
});

it('is busy while a program is installed or a session runs', async () => {
  const agents = await createAgents();
  expect(agents.isBusy).toBe(false);

  const job = vi.spyOn(agents.setups, 'job', 'get').mockReturnValue(setupJob(true));
  expect(agents.isBusy).toBe(true);
  job.mockReturnValue(setupJob(false));
  expect(agents.isBusy).toBe(false);

  vi.spyOn(agents.sessions, 'isBusy', 'get').mockReturnValue(true);
  expect(agents.isBusy).toBe(true);
});
