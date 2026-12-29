import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { activateMessage } from '../../service-worker/messages';
import { AppUpdates } from './app-updates';

class FakeWorker extends EventTarget {
  readonly postMessage = vi.fn();
  constructor(public state: string) {
    super();
  }
  becomes(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

function fakeBrowser({ active = true, waiting = null as FakeWorker | null } = {}) {
  const registration = Object.assign(new EventTarget(), {
    active: active ? new FakeWorker('activated') : null,
    waiting,
    installing: null as FakeWorker | null,
    update: vi.fn(() => Promise.resolve()),
  });
  const container = Object.assign(new EventTarget(), {
    getRegistration: vi.fn(() => Promise.resolve(waiting ? registration : undefined)),
    register: vi.fn(() => Promise.resolve(registration)),
  });
  const document = Object.assign(new EventTarget(), { readyState: 'complete', visibilityState: 'visible' });
  const reload = vi.fn();
  let now = 0;
  const target = Object.assign(new EventTarget(), {
    navigator: { serviceWorker: container },
    document,
    location: { reload },
    performance: { now: () => now },
    setTimeout: (run: () => void, delay: number) => setTimeout(run, delay),
    clearTimeout: (timer: ReturnType<typeof setTimeout>) => clearTimeout(timer),
    setInterval: (run: () => void, delay: number) => setInterval(run, delay),
  }) as unknown as Window;
  const findUpdate = () => {
    const worker = new FakeWorker('installing');
    registration.installing = worker;
    registration.dispatchEvent(new Event('updatefound'));
    return worker;
  };
  const finishInstall = (worker: FakeWorker) => {
    registration.installing = null;
    registration.waiting = worker;
    worker.becomes('installed');
  };
  const passes = (milliseconds: number) => {
    now += milliseconds;
  };
  return { target, container, registration, reload, findUpdate, finishInstall, passes };
}

async function started(browser: ReturnType<typeof fakeBrowser>) {
  const updates = new AppUpdates(browser.target, true);
  await updates.start();
  return updates;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('AppUpdates', () => {
  it('does nothing when the worker is off or the browser has none', async () => {
    const off = fakeBrowser();
    await new AppUpdates(off.target, false).start();
    const without = new AppUpdates({ navigator: {} } as Window, true);
    await without.start();

    expect(off.container.register).not.toHaveBeenCalled();
    expect(without.snapshot().isSupported).toBe(false);
  });

  it('registers the worker past the cache of the browser', async () => {
    const browser = fakeBrowser();

    await started(browser);

    expect(browser.container.register).toHaveBeenCalledWith('/sw.js', { updateViaCache: 'none' });
  });

  it('goes on without the worker when the browser refuses it', async () => {
    const browser = fakeBrowser();
    browser.container.register.mockRejectedValue(new Error('private window'));

    await expect(started(browser)).resolves.toBeInstanceOf(AppUpdates);
  });

  it('takes over a waiting version at once, before anybody writes', async () => {
    const waiting = new FakeWorker('installed');
    const browser = fakeBrowser({ waiting });

    const starting = started(browser);
    await vi.advanceTimersByTimeAsync(0);
    expect(waiting.postMessage).toHaveBeenCalledWith(activateMessage);
    expect(browser.reload).not.toHaveBeenCalled();
    browser.container.dispatchEvent(new Event('controllerchange'));
    await starting;
    await vi.advanceTimersByTimeAsync(5000);

    expect(browser.reload).toHaveBeenCalledOnce();
  });

  it('offers a waiting version that does not take over at start, instead of loading again and again', async () => {
    const browser = fakeBrowser({ waiting: new FakeWorker('installed') });

    const starting = started(browser);
    await vi.advanceTimersByTimeAsync(1000);
    const updates = await starting;
    browser.container.dispatchEvent(new Event('controllerchange'));
    await vi.advanceTimersByTimeAsync(5000);

    expect(browser.reload).not.toHaveBeenCalled();
    expect(updates.snapshot()).toMatchObject({ isReady: true, isReloading: false });
  });

  it('is ready once a new version is installed, and stays so', async () => {
    const browser = fakeBrowser();
    const updates = await started(browser);
    const listener = vi.fn();
    updates.subscribe(listener);

    const worker = browser.findUpdate();
    expect(updates.snapshot().isReady).toBe(false);
    browser.finishInstall(worker);
    worker.becomes('activating');

    expect(updates.snapshot().isReady).toBe(true);
    expect(listener).toHaveBeenCalled();
  });

  it('does not call the first install a new version', async () => {
    const browser = fakeBrowser({ active: false });
    const updates = await started(browser);

    browser.finishInstall(browser.findUpdate());

    expect(updates.snapshot().isReady).toBe(false);
  });

  it('never reloads by itself when another tab activates the new version', async () => {
    const browser = fakeBrowser();
    await started(browser);

    browser.finishInstall(browser.findUpdate());
    browser.container.dispatchEvent(new Event('controllerchange'));
    vi.advanceTimersByTime(60_000);

    expect(browser.reload).not.toHaveBeenCalled();
  });

  it('reloads anyway when the new version does not take over', async () => {
    const browser = fakeBrowser();
    const updates = await started(browser);
    browser.finishInstall(browser.findUpdate());

    updates.reload();
    expect(updates.snapshot().isReloading).toBe(true);
    await vi.advanceTimersByTimeAsync(3000);

    expect(browser.reload).toHaveBeenCalledOnce();
  });

  it('looks for a new version at most every 15 minutes', async () => {
    const browser = fakeBrowser();
    await started(browser);
    const look = () => browser.target.dispatchEvent(new Event('online'));

    look();
    browser.passes(15 * 60 * 1000);
    look();
    look();
    browser.target.document.dispatchEvent(new Event('visibilitychange'));

    expect(browser.registration.update).toHaveBeenCalledOnce();
  });

  it('looks again at once after a check that failed', async () => {
    const browser = fakeBrowser();
    await started(browser);
    browser.registration.update.mockRejectedValueOnce(new Error('offline'));
    browser.passes(15 * 60 * 1000);

    browser.target.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    browser.target.dispatchEvent(new Event('online'));

    expect(browser.registration.update).toHaveBeenCalledTimes(2);
  });

  it('waits for the newest version before it reloads to it', async () => {
    const browser = fakeBrowser();
    const updates = await started(browser);
    let worker: FakeWorker | undefined;
    browser.registration.update.mockImplementation(() => {
      worker = browser.findUpdate();
      return Promise.resolve();
    });

    const reloading = updates.reloadToNewest();
    await vi.advanceTimersByTimeAsync(0);
    expect(browser.reload).not.toHaveBeenCalled();
    browser.finishInstall(worker!);
    await reloading;
    browser.container.dispatchEvent(new Event('controllerchange'));
    await vi.advanceTimersByTimeAsync(0);

    expect(worker!.postMessage).toHaveBeenCalledWith(activateMessage);
    expect(browser.reload).toHaveBeenCalledOnce();
  });

  it.each([
    ['the search fails', () => Promise.reject(new Error('offline'))],
    ['the install never ends', () => Promise.resolve()],
  ])('loads the page again when %s', async (_case, update) => {
    const browser = fakeBrowser();
    const updates = await started(browser);
    browser.findUpdate();
    browser.registration.update.mockImplementation(update);

    const reloading = updates.reloadToNewest();
    await vi.advanceTimersByTimeAsync(30_000);
    await reloading;

    expect(browser.reload).toHaveBeenCalledOnce();
  });
});
