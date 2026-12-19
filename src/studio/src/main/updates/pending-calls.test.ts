import { expect, it, vi } from 'vitest';

import { PendingCalls } from './pending-calls';

it('waits for running calls, also when one fails', async () => {
  const calls = new PendingCalls();
  const order: string[] = [];
  let finish = () => undefined as void;
  const saved = calls.track(new Promise<void>((resolve) => (finish = resolve))).then(() => order.push('saved'));
  const refused = calls.track(Promise.reject(new Error('refused'))).catch(() => undefined);
  const settled = calls.settled(60_000).then((hasFinished) => order.push(`settled ${hasFinished}`));
  await refused;
  finish();
  await Promise.all([saved, settled]);

  expect(order).toEqual(['saved', 'settled true']);
});

it('tells whether a call is running', async () => {
  const calls = new PendingCalls();
  expect(calls.isRunning).toBe(false);
  let finish = () => undefined as void;
  const call = calls.track(new Promise<void>((resolve) => (finish = resolve)));
  expect(calls.isRunning).toBe(true);
  finish();
  await call;

  expect(calls.isRunning).toBe(false);
});

it('waits for a save that starts right after another one', async () => {
  vi.useFakeTimers();
  const calls = new PendingCalls();
  const order: string[] = [];
  const save = (name: string) =>
    calls.track(new Promise((resolve) => setTimeout(resolve, 1_000))).then(() => order.push(name));
  void save('first').then(() => setTimeout(() => void save('second'), 20));
  const settled = calls.settled(5_000).then(() => order.push('settled'));
  await vi.advanceTimersByTimeAsync(3_000);
  await settled;

  expect(order).toEqual(['first', 'second', 'settled']);
  vi.useRealTimers();
});

it('gives up after the timeout and says so', async () => {
  vi.useFakeTimers();
  const calls = new PendingCalls();
  void calls.track(new Promise(() => undefined));
  const settled = calls.settled(5_000);
  await vi.advanceTimersByTimeAsync(5_000);

  await expect(settled).resolves.toBe(false);
  vi.useRealTimers();
});
