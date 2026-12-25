import { chmod, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { AgentFailure, AgentId, AgentImageShape, type SetupJob } from '../../preload/agent-api';
import { StudioAgents } from './studio-agents';
import { temporaryFolder } from './test-dependencies';

async function createAgents({ programs = {} }: { programs?: Record<string, string> } = {}) {
  const root = await temporaryFolder();
  for (const [name, script] of Object.entries(programs)) {
    await writeFile(join(root, name), `#!/bin/sh\n${script}\n`);
    await chmod(join(root, name), 0o755);
  }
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

const claude = `case "$1" in --version) echo '9.0.0' ;; auth) echo '{"loggedIn":true}' ;; esac`;
const codex = (loggedIn: boolean) =>
  `case "$1" in --version) echo 'codex-cli 9.0.0' ;; login) exit ${loggedIn ? 0 : 1} ;; esac`;
const wish = { shape: AgentImageShape.Square, prompt: 'A lamp keeper' };

describe.skipIf(process.platform === 'win32')('the agent that makes pictures', () => {
  const onMac = process.platform === 'darwin';

  it('is the ready one that can, also when another comes first', async () => {
    const agents = await createAgents({ programs: { claude, codex: codex(true) } });
    const view = agents.view();

    expect(view.defaultId).toBe(AgentId.Claude);
    expect(view.agents.map(({ canMakeImages }) => canMakeImages)).toEqual([false, true, false]);
    expect(view.imageAgentId).toBe(onMac ? AgentId.Codex : null);
  });

  it('is none with Claude alone, or with Codex logged out', async () => {
    for (const programs of [{ claude }, { claude, codex: codex(false) }] as Record<string, string>[]) {
      const agents = await createAgents({ programs });

      expect(agents.view().imageAgentId).toBeNull();
      await expect(agents.makeImage(wish)).resolves.toEqual({ image: null, failure: AgentFailure.NoAgent });
    }
  });

  it('is none when Codex is switched off', async () => {
    const agents = await createAgents({ programs: { codex: codex(true) } });
    await agents.saveSettings([{ id: AgentId.Codex, isEnabled: false, files: 'off', hasWeb: false }]);

    expect(agents.view().imageAgentId).toBeNull();
    await expect(agents.makeImage(wish)).resolves.toMatchObject({ failure: AgentFailure.NoAgent });
  });

  it.skipIf(onMac)('says that this system cannot run it', async () => {
    const agents = await createAgents({ programs: { codex: codex(true) } });

    await expect(agents.makeImage(wish)).resolves.toMatchObject({ failure: AgentFailure.NeedsMacOs });
  });
});
