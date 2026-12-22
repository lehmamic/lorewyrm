import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RefreshResult } from '../relay/refresh-result';
import { deferred } from '../test/deferred';
import { createRefreshController } from './create-refresh-controller';

const second = 1_000;

function setUp() {
  const state = { isOnline: true };
  const refresh = vi.fn(() => Promise.resolve(RefreshResult.Refreshed));
  const onRunningChange = vi.fn();
  const controller = createRefreshController({
    refresh,
    now: () => Instant.ofEpochMilli(vi.getMockedSystemTime()!.valueOf()),
    isOnline: () => state.isOnline,
    onRunningChange,
  });
  const beAwayFor = async (seconds: number) => {
    controller.leave();
    await vi.advanceTimersByTimeAsync(seconds * second);
    controller.comeBack();
    await vi.advanceTimersByTimeAsync(0);
  };

  return { state, refresh, onRunningChange, controller, beAwayFor };
}

describe('createRefreshController', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    [59, 0],
    [60, 1],
  ])('after %i seconds away it refreshes %i times', async (seconds, times) => {
    const { refresh, beAwayFor } = setUp();

    await beAwayFor(seconds);

    expect(refresh).toHaveBeenCalledTimes(times);
  });

  it('counts the time away from the first sign of leaving', async () => {
    const { refresh, controller } = setUp();
    controller.leave();
    await vi.advanceTimersByTimeAsync(40 * second);
    controller.leave();
    await vi.advanceTimersByTimeAsync(20 * second);

    controller.comeBack();
    controller.comeBack();

    expect(refresh).toHaveBeenCalledOnce();
  });

  it('postpones an automatic refresh to 30 seconds after the last one and does it once', async () => {
    const { refresh, controller } = setUp();
    controller.reconnect();
    await vi.advanceTimersByTimeAsync(10 * second);

    controller.reconnect();
    controller.reconnect();
    await vi.advanceTimersByTimeAsync(19 * second);
    expect(refresh).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(second);
    expect(refresh).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(120 * second);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('refreshes by hand at any time, which replaces a postponed refresh', async () => {
    const { refresh, controller } = setUp();
    controller.reconnect();
    await vi.advanceTimersByTimeAsync(second);
    controller.reconnect();

    await controller.refresh();
    await vi.advanceTimersByTimeAsync(120 * second);

    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('joins a refresh that is running', async () => {
    const { refresh, controller, onRunningChange } = setUp();
    const running = deferred<RefreshResult>();
    refresh.mockReturnValueOnce(running.promise);

    const results = [controller.refresh(), controller.refresh()];
    running.resolve(RefreshResult.Refreshed);
    await Promise.all(results);

    expect(refresh).toHaveBeenCalledOnce();
    expect(onRunningChange.mock.calls).toEqual([[true], [false]]);
  });

  it('does nothing on its own while offline, also when the postponed time comes', async () => {
    const { state, refresh, controller, beAwayFor } = setUp();
    state.isOnline = false;
    await beAwayFor(90);
    expect(refresh).not.toHaveBeenCalled();

    state.isOnline = true;
    controller.reconnect();
    await vi.advanceTimersByTimeAsync(second);
    controller.reconnect();
    state.isOnline = false;
    await vi.advanceTimersByTimeAsync(60 * second);

    expect(refresh).toHaveBeenCalledOnce();
  });

  it('tries a failed automatic refresh once more, since the network is often late', async () => {
    const { refresh, controller } = setUp();
    refresh.mockResolvedValue(RefreshResult.Failed);

    controller.reconnect();
    await vi.advanceTimersByTimeAsync(300 * second);

    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('reports a refresh that throws as failed', async () => {
    const { refresh, controller } = setUp();
    refresh.mockRejectedValue(new Error('broken'));

    expect(await controller.refresh()).toBe(RefreshResult.Failed);
  });
});
