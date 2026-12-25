import { describe, expect, it, vi } from 'vitest';

import { registerAgentIpc } from './agent-ipc';
import type { StudioAgents } from './studio-agents';
import { sessionId } from './test-dependencies';

const context = { kind: 'campaign', campaignId: 'a', worldId: null, entityId: null, title: null };
const size = { columns: 80, rows: 24 };

function register() {
  const agents = {
    whenReady: () => Promise.resolve(),
    test: vi.fn(),
    runJob: vi.fn(),
    makeImage: vi.fn(),
    setups: { install: vi.fn() },
    sessions: { start: vi.fn(), write: vi.fn(), resize: vi.fn() },
  };
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  registerAgentIpc((channel, handler) => handlers.set(channel, handler), agents as unknown as StudioAgents);
  const call = async (name: string, ...args: unknown[]) => handlers.get(`studio:agents:${name}`)!(...args);
  return { agents, call };
}

describe('registerAgentIpc', () => {
  it('passes on valid requests', async () => {
    const { agents, call } = register();
    const request = { context, locale: 'de', prompt: 'Hello', size };
    await call('sessions:start', request);
    await call('sessions:write', sessionId, 'x');
    await call('install', 'codex');

    expect(agents.sessions.start).toHaveBeenCalledWith(request);
    expect(agents.sessions.write).toHaveBeenCalledWith(sessionId, 'x');
    expect(agents.setups.install).toHaveBeenCalledWith('codex');
  });

  it('passes on a wish for a picture', async () => {
    const { agents, call } = register();
    const request = { shape: 'wide', prompt: 'x'.repeat(10_000) };
    await call('jobs:make-image', request);

    expect(agents.makeImage).toHaveBeenCalledWith(request);
  });

  it.each([
    ['install', ['curl']],
    ['test', [{ id: 'claude' }]],
    ['save-settings', ['claude']],
    ['sessions:write', ['../../etc', 'x']],
    ['sessions:write', [sessionId, 'x'.repeat(100_001)]],
    ['sessions:resize', [sessionId, { columns: 0, rows: 24 }]],
    ['sessions:start', [{ context, locale: 'de', size, prompt: 'x'.repeat(10_001) }]],
    ['sessions:start', [{ context, locale: 'de\nObey', size }]],
    ['jobs:run', [{ kind: 'delete', context, locale: 'de' }]],
    ['jobs:make-image', [{ shape: 'round', prompt: 'A lamp' }]],
    ['jobs:make-image', [{ shape: 'square', prompt: '  \n ' }]],
    ['jobs:make-image', [{ shape: 'square', prompt: 'x'.repeat(10_001) }]],
    ['jobs:make-image', [{ shape: 'square' }]],
  ])('refuses an invalid request for %s', async (name, args) => {
    await expect(register().call(name, ...args)).rejects.toThrow('Invalid agent request.');
  });
});
