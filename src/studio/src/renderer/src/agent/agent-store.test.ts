import { describe, expect, it, vi } from 'vitest';

import type { CurrentView } from '@lorewyrm/shared';

import { agentSession, fakeApi, testStorage } from '../test/render-agent';
import { AgentStore, panelLimits, readWidth } from './agent-store';
import { createOutputWriter } from './create-output-writer';

const view: CurrentView = { kind: 'campaign', campaignId: 'c1', worldId: null, entityId: null, title: null };

async function connected(sessions = [agentSession()]) {
  const { api, emit } = fakeApi(undefined, sessions);
  const store = new AgentStore(api, testStorage);
  const disconnect = store.connect();
  await vi.waitFor(() => expect(store.snapshot().view).not.toBeNull());
  return { api, emit, store, disconnect };
}

describe('AgentStore', () => {
  it('sends a question into the running session of the campaign and confirms it with Enter', async () => {
    const { api, store } = await connected();
    await store.ask('What\nnext?\u001b', view, 'en');

    expect(api.sessions.write.mock.calls).toEqual([
      ['s1', 'What next?'],
      ['s1', '\r'],
    ]);
    expect(store.snapshot()).toMatchObject({ isOpen: true, selectedId: 's1' });
  });

  it('starts a session for a question in another campaign', async () => {
    const { api, store } = await connected();
    await store.ask('What next?', { ...view, campaignId: 'c2' }, 'en');

    expect(api.sessions.write).not.toHaveBeenCalled();
    expect(api.sessions.start).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: 'What next?', context: expect.objectContaining({ campaignId: 'c2' }) }),
    );
  });

  it('lets the session steer the app that got the question, until the sign-out', async () => {
    const { store, disconnect } = await connected();
    await store.ask('What next?', view, 'en');
    expect(store.steering.snapshot().sessionId).toBe('s1');

    store.steering.takeOver();
    await store.start(view, 'en');
    expect(store.steering.snapshot().sessionId).toBeNull();
    await store.start(view, 'en', 'Show the gate');
    expect(store.steering.snapshot().sessionId).toBe('s1');

    disconnect();
    expect(store.steering.snapshot().sessionId).toBeNull();
  });

  it('remembers the panel and forgets the sessions after the sign-out', async () => {
    const { store, disconnect } = await connected();
    store.setOpen(true);
    store.setWidth(500);
    disconnect();

    expect(store.snapshot().sessions).toEqual([]);
    expect(new AgentStore(fakeApi().api, testStorage).snapshot()).toMatchObject({ isOpen: true, width: 500 });
  });

  it('keeps a stored width inside the limits', () => {
    expect([null, 'x', '1', '9999'].map(readWidth)).toEqual([
      panelLimits.initial,
      panelLimits.initial,
      panelLimits.min,
      panelLimits.max,
    ]);
  });
});

describe('createOutputWriter', () => {
  it('writes every character once, whatever arrives before the stored output', () => {
    const parts: string[] = [];
    const writer = createOutputWriter(0, ({ data }) => parts.push(data));
    writer.add({ data: 'cd', end: 4 });
    writer.add({ data: 'ef', end: 6 });
    writer.restore({ data: 'abcde', end: 5 });
    writer.add({ data: 'g', end: 7 });

    expect(parts.join('')).toBe('abcdefg');
  });
});
