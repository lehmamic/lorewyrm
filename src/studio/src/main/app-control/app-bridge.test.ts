import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AppControlRequest } from '../../preload/app-control-api';
import { AppBridge } from './app-bridge';

function setUp(isOpen = true) {
  const sent: AppControlRequest[] = [];
  const bridge = new AppBridge((request) => {
    sent.push(request);
    return isOpen;
  }, 1_000);
  return { bridge, sent };
}

describe('AppBridge', () => {
  afterEach(() => vi.useRealTimers());

  it('matches answers to requests by their id', async () => {
    const { bridge, sent } = setUp();
    const first = bridge.request('s1', { kind: 'view' });
    const second = bridge.request('s1', { kind: 'list' });
    expect(sent.map(({ sessionId, action }) => [sessionId, action.kind])).toEqual([
      ['s1', 'view'],
      ['s1', 'list'],
    ]);

    bridge.answer({ id: 'unknown', result: 'x', error: null });
    bridge.answer(null);
    bridge.answer({ id: sent[1]!.id, result: ['b'], error: null });
    bridge.answer({ id: sent[0]!.id, error: 'No.' });

    await expect(second).resolves.toEqual(['b']);
    await expect(first).rejects.toThrow('No.');
  });

  it('fails without an answer in time and ignores a late one', async () => {
    vi.useFakeTimers();
    const { bridge, sent } = setUp();
    const request = expect(bridge.request('s1', { kind: 'view' })).rejects.toThrow('in time');
    await vi.advanceTimersByTimeAsync(1_000);
    await request;

    expect(() => bridge.answer({ id: sent[0]!.id, result: 1, error: null })).not.toThrow();
  });

  it('fails when the window is gone, before or during a request', async () => {
    await expect(setUp(false).bridge.request('s1', { kind: 'view' })).rejects.toThrow('closed');

    const { bridge } = setUp();
    const requests = [bridge.request('s1', { kind: 'view' }), bridge.request('s1', { kind: 'list' })];
    bridge.windowClosed();
    const results = await Promise.allSettled(requests);
    expect(results.map(({ status }) => status)).toEqual(['rejected', 'rejected']);
  });

  it('refuses an answer that is too large', async () => {
    const { bridge, sent } = setUp();
    const request = bridge.request('s1', { kind: 'view' });
    bridge.answer({ id: sent[0]!.id, result: 'x'.repeat(1_000_001), error: null });

    await expect(request).rejects.toThrow('too large');
  });
});
