import { EventEmitter } from 'node:events';

import { beforeEach, expect, it, vi } from 'vitest';

import { createUpdateEngine } from './update-engine';

const { native, updater } = vi.hoisted(() => ({
  native: {} as EventEmitter,
  updater: {} as EventEmitter & { downloadUpdate: () => Promise<unknown> },
}));
vi.mock('electron', () => ({ autoUpdater: native }));
vi.mock('electron-updater', () => ({ default: { autoUpdater: updater } }));

const listenerCounts = () => [
  native.listenerCount('update-downloaded'),
  native.listenerCount('error'),
  updater.listenerCount('download-progress'),
];

function startDownload() {
  const result = { state: 'running' };
  const onProgress = vi.fn();
  const done = createUpdateEngine().download(onProgress);
  done.then(
    () => (result.state = 'ready'),
    () => (result.state = 'failed'),
  );
  return { done, result, onProgress };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => {
  for (const emitter of [native, updater]) {
    Object.setPrototypeOf(emitter, EventEmitter.prototype);
    EventEmitter.call(emitter);
    emitter.removeAllListeners();
  }
  updater.downloadUpdate = () => Promise.resolve([]);
});

it('is ready only when Squirrel has the update, and passes on the progress', async () => {
  const { done, result, onProgress } = startDownload();
  updater.emit('download-progress', { percent: 40 });
  await settle();
  expect(result.state).toBe('running');

  native.emit('update-downloaded');
  await done;

  expect(onProgress).toHaveBeenCalledExactlyOnceWith(40);
  expect(listenerCounts()).toEqual([0, 0, 0]);
});

it('is not ready before the download itself has ended', async () => {
  let finish = (_files: unknown) => undefined as void;
  updater.downloadUpdate = () => new Promise((resolve) => (finish = resolve));
  const { done, result } = startDownload();
  native.emit('update-downloaded');
  await settle();
  expect(result.state).toBe('running');

  finish([]);
  await expect(done).resolves.toBeUndefined();
});

it('fails when Squirrel refuses the update after the download', async () => {
  const { done } = startDownload();
  await settle();
  native.emit('error', new Error('Code signature did not pass validation'));

  await expect(done).rejects.toThrow('Code signature');
  expect(listenerCounts()).toEqual([0, 0, 0]);
});

it('fails when the download fails', async () => {
  updater.downloadUpdate = () => Promise.reject(new Error('offline'));
  const { done } = startDownload();

  await expect(done).rejects.toThrow('offline');
  expect(listenerCounts()).toEqual([0, 0, 0]);
});
