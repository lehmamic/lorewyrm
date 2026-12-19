import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Clock, Instant, ZoneOffset } from '@js-joda/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UpdateBlocker, UpdateChannel, UpdateError, UpdateState, type UpdateView } from '../../preload/update-api';
import { temporaryFolder } from '../agents/test-dependencies';
import { createFakeUpdateEngine } from './fake-update-engine';
import { checkIntervalMs, firstCheckDelayMs, type Schedule, StudioUpdater } from './studio-updater';
import type { UpdateEngine } from './update-engine';
import { UpdateSettingsStore } from './update-settings-store';

const now = '2026-12-01T10:00:00Z';
const manual = { isAutomatic: false, channel: 'stable' };
const automatic = { isAutomatic: true, channel: 'stable' };

let file: string;
let order: string[];
let blocked: UpdateBlocker | null;
let isSaved: boolean;
let isSaving: boolean;

beforeEach(async () => {
  file = join(await temporaryFolder(), 'updates.json');
  order = [];
  blocked = null;
  isSaved = true;
  isSaving = false;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

function fakeEngine(latest: { stable?: string; test?: string } = {}) {
  let allowsTest = false;
  let reportError = (_error: unknown) => undefined as void;
  const engine = {
    quitsApp: true,
    configure: vi.fn(({ allowsTestVersions }: { allowsTestVersions: boolean }) => {
      allowsTest = allowsTestVersions;
    }),
    check: vi.fn(() => Promise.resolve((allowsTest ? (latest.test ?? latest.stable) : latest.stable) ?? null)),
    download: vi.fn((onProgress: (percent: number) => void) => {
      onProgress(49.6);
      return Promise.resolve();
    }),
    install: vi.fn(() => void order.push('install')),
    onError: (listener: (error: unknown) => void) => {
      reportError = listener;
    },
  } satisfies UpdateEngine;
  return { engine, latest, reportError: (error: unknown) => reportError(error) };
}

function fakeTimer() {
  let job: { run: () => void; delayMs: number } | null = null;
  const schedule: Schedule = (run, delayMs) => {
    job = { run, delayMs };
    return () => {
      job = null;
    };
  };
  return { schedule, delay: () => job?.delayMs ?? null, fire: () => job?.run() };
}

async function start(engine: UpdateEngine | null, stored?: unknown, version = '1.0.0') {
  if (stored !== undefined) {
    await writeFile(file, JSON.stringify(stored));
  }
  const timer = fakeTimer();
  const seen: UpdateView[] = [];
  const cancelQuit = vi.fn();
  const updater = new StudioUpdater({
    engine,
    version,
    store: new UpdateSettingsStore(file, version),
    onChange: (view) => seen.push(view),
    blocker: () => blocked,
    isSaving: () => isSaving,
    finishPendingWork: () => {
      order.push('finish');
      return Promise.resolve(isSaved);
    },
    prepareQuit: () => {
      order.push('prepare');
      return Promise.resolve();
    },
    cancelQuit,
    schedule: timer.schedule,
    clock: Clock.fixed(Instant.parse(now), ZoneOffset.UTC),
  });
  await updater.start();
  return { updater, timer, seen, cancelQuit };
}

const saved = async () => JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}

describe('settings', () => {
  it('starts automatic, with the channel of the first version, and keeps it for the finished version', async () => {
    const { updater } = await start(fakeEngine().engine, undefined, '1.0.0-beta.5');
    expect(updater.view()).toMatchObject({ isAutomatic: true, channel: UpdateChannel.Test });
    await expect(saved()).resolves.toMatchObject({ isAutomatic: true, channel: 'test' });

    const later = await start(fakeEngine().engine, undefined, '1.0.0');
    expect(later.updater.view().channel).toBe(UpdateChannel.Test);
  });

  it('uses the stable channel for a finished version and survives a broken file', async () => {
    const { updater } = await start(fakeEngine().engine, { isAutomatic: 'yes', channel: 'nightly', lastCheck: 5 });

    expect(updater.view()).toMatchObject({ isAutomatic: true, channel: UpdateChannel.Stable, lastCheck: null });
  });

  it('keeps the old setting when saving fails', async () => {
    const { engine } = fakeEngine();
    const { updater, timer } = await start(engine, manual);
    await rm(file);
    await mkdir(file);

    await expect(updater.setChannel(UpdateChannel.Test)).rejects.toThrow();
    await expect(updater.setAutomatic(true)).rejects.toThrow();

    expect(updater.view()).toMatchObject({ isAutomatic: false, channel: UpdateChannel.Stable });
    expect(timer.delay()).toBeNull();
    expect(engine.configure).not.toHaveBeenCalledWith({ allowsTestVersions: true });
  });

  it('plans checks only while updates are automatic', async () => {
    const { updater, timer } = await start(fakeEngine().engine, manual);
    expect(timer.delay()).toBeNull();
    await updater.setAutomatic(true);
    expect(timer.delay()).toBe(firstCheckDelayMs);
    await updater.setAutomatic(false);
    expect(timer.delay()).toBeNull();
  });
});

describe('check and download', () => {
  it('checks after the start and every four hours, and downloads in the background', async () => {
    const { engine } = fakeEngine({ stable: '1.1.0' });
    const { updater, timer, seen } = await start(engine, automatic);
    expect(timer.delay()).toBe(firstCheckDelayMs);

    timer.fire();
    expect(timer.delay()).toBe(checkIntervalMs);
    await vi.waitFor(() => expect(updater.view().status).toEqual({ state: UpdateState.Ready, version: '1.1.0' }));

    expect(seen.map(({ status }) => status)).toContainEqual({ state: 'downloading', version: '1.1.0', percent: 50 });
    expect(updater.view().lastCheck).toBe(now);
    await expect(saved()).resolves.toMatchObject({ lastCheck: now });
    await updater.check();
    expect(engine.check).toHaveBeenCalledOnce();
  });

  it('only offers the download when updates are not automatic', async () => {
    const { engine } = fakeEngine({ stable: '1.1.0' });
    const { updater } = await start(engine, manual);

    expect((await updater.check()).status).toEqual({ state: UpdateState.Available, version: '1.1.0' });
    expect(engine.download).not.toHaveBeenCalled();
    expect((await updater.download()).status).toEqual({ state: UpdateState.Ready, version: '1.1.0' });
    expect(order).toEqual([]);
  });

  it('shows no update and a failed check, and looks again', async () => {
    const { engine, latest } = fakeEngine();
    const { updater } = await start(engine, manual);
    expect((await updater.check()).status).toEqual({ state: UpdateState.None });

    engine.check.mockRejectedValueOnce(new Error('offline'));
    expect((await updater.check()).status).toEqual({ state: UpdateState.Error, error: UpdateError.CheckFailed });

    latest.stable = '1.1.0';
    expect((await updater.check()).status.state).toBe(UpdateState.Available);
  });

  it('ends a failed download in an error and tries again', async () => {
    const { engine } = fakeEngine({ stable: '1.1.0' });
    engine.download.mockRejectedValueOnce(new Error('reset'));
    const { updater } = await start(engine, manual);
    await updater.check();

    expect((await updater.download()).status).toEqual({ state: UpdateState.Error, error: UpdateError.DownloadFailed });
    expect((await updater.check()).status.state).toBe(UpdateState.Available);
  });

  it('never checks without an engine', async () => {
    const { updater, timer } = await start(null, automatic);

    expect((await updater.check()).status).toEqual({ state: UpdateState.Idle });
    expect(updater.view().isAvailable).toBe(false);
    expect(timer.delay()).toBeNull();
  });
});

describe('channel', () => {
  it('checks again on the new channel', async () => {
    const { engine } = fakeEngine({ test: '1.1.0-beta.1' });
    const { updater } = await start(engine, manual);

    const view = await updater.setChannel(UpdateChannel.Test);

    expect(view).toMatchObject({ channel: 'test', status: { state: 'available', version: '1.1.0-beta.1' } });
    await expect(saved()).resolves.toMatchObject({ channel: 'test' });
  });

  it('waits for a running check and ignores its result', async () => {
    const { engine } = fakeEngine({ stable: '1.0.1', test: '1.1.0-beta.1' });
    const slow = deferred<string>();
    engine.check.mockReturnValueOnce(slow.promise);
    const { updater } = await start(engine, automatic);
    const first = updater.check();

    const changed = updater.setChannel(UpdateChannel.Test);
    await vi.waitFor(() => expect(updater.view().channel).toBe('test'));
    slow.resolve('1.0.1');
    await Promise.all([first, changed]);

    await vi.waitFor(() => expect(updater.view().status).toEqual({ state: 'ready', version: '1.1.0-beta.1' }));
    expect(engine.download).toHaveBeenCalledOnce();
  });

  it('keeps a downloaded test version ready', async () => {
    const { updater } = await start(fakeEngine({ test: '1.2.0-beta.1' }).engine, { ...manual, channel: 'test' });
    await updater.check();
    await updater.download();

    const view = await updater.setChannel(UpdateChannel.Stable);

    expect(view).toMatchObject({ channel: 'stable', status: { state: 'ready', version: '1.2.0-beta.1' } });
  });
});

describe('install', () => {
  async function startReady(engine: UpdateEngine) {
    const result = await start(engine, manual);
    await result.updater.check();
    await result.updater.download();
    return result;
  }

  it('finishes pending work first, then gets ready to quit and installs once', async () => {
    const { updater } = await startReady(fakeEngine({ stable: '1.1.0' }).engine);

    await expect(updater.prepareInstall()).resolves.toBeNull();
    expect(order).toEqual(['finish']);
    await expect(Promise.all([updater.install(), updater.install()])).resolves.toEqual([null, null]);

    expect(order).toEqual(['finish', 'prepare', 'install']);
  });

  it('refuses without a downloaded update', async () => {
    const { updater } = await start(fakeEngine({ stable: '1.1.0' }).engine, manual);
    await updater.check();

    await expect(updater.prepareInstall()).rejects.toThrow('No update is ready.');
    await expect(updater.install()).rejects.toThrow('No update is ready.');
    expect(order).toEqual([]);
  });

  it('refuses while an agent works, also when it starts in the last moment', async () => {
    const { updater } = await startReady(fakeEngine({ stable: '1.1.0' }).engine);
    blocked = UpdateBlocker.AgentBusy;
    await expect(updater.prepareInstall()).resolves.toBe(UpdateBlocker.AgentBusy);
    expect(order).toEqual([]);

    blocked = null;
    await expect(updater.prepareInstall()).resolves.toBeNull();
    blocked = UpdateBlocker.AgentBusy;
    await expect(updater.install()).resolves.toBe(UpdateBlocker.AgentBusy);
    expect(order).toEqual(['finish']);
    expect(updater.view().status.state).toBe(UpdateState.Ready);

    blocked = null;
    await updater.install();
    expect(order).toEqual(['finish', 'prepare', 'install']);
  });

  it('refuses while a save does not end', async () => {
    const { updater } = await startReady(fakeEngine({ stable: '1.1.0' }).engine);
    isSaved = false;

    await expect(updater.prepareInstall()).resolves.toBe(UpdateBlocker.SavePending);

    expect(order).toEqual(['finish']);
    expect(updater.view().status.state).toBe(UpdateState.Ready);
  });

  it('refuses when a save starts after the preparation', async () => {
    const { updater } = await startReady(fakeEngine({ stable: '1.1.0' }).engine);
    await expect(updater.prepareInstall()).resolves.toBeNull();
    isSaving = true;

    await expect(updater.install()).resolves.toBe(UpdateBlocker.SavePending);

    expect(order).toEqual(['finish']);
    expect(updater.view().status.state).toBe(UpdateState.Ready);

    isSaving = false;
    await expect(updater.install()).resolves.toBeNull();
    expect(order).toEqual(['finish', 'prepare', 'install']);
  });

  it('stays open and offers another check when the installation fails', async () => {
    const { engine, reportError } = fakeEngine({ stable: '1.1.0' });
    const { updater, cancelQuit } = await startReady(engine);
    await updater.install();

    reportError(new Error('Code signature did not pass validation'));

    expect(updater.view().status).toEqual({ state: UpdateState.Error, error: UpdateError.InstallFailed });
    expect(cancelQuit).toHaveBeenCalledOnce();
    await updater.check();
    await updater.download();
    await updater.install();
    expect(engine.install).toHaveBeenCalledTimes(2);
  });

  it('leaves the errors of a check to the check', async () => {
    const { engine, reportError } = fakeEngine();
    const { updater, cancelQuit } = await start(engine, manual);
    reportError(new Error('offline'));

    expect(updater.view().status).toEqual({ state: UpdateState.Idle });
    expect(cancelQuit).not.toHaveBeenCalled();
  });

  it('never gets ready to quit for the fake engine', async () => {
    const { updater } = await startReady(createFakeUpdateEngine('1.1.0'));

    await expect(updater.install()).resolves.toBeNull();

    expect(order).toEqual([]);
  });
});
