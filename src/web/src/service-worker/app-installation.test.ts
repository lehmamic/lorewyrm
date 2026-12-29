import { describe, expect, it, vi } from 'vitest';

import { AppInstallation, InstallState } from './app-installation';

function fakeWindow({ standaloneMode = false, standalone = undefined as boolean | undefined } = {}) {
  return Object.assign(new EventTarget(), {
    matchMedia: () => ({ matches: standaloneMode }),
    navigator: { standalone },
  }) as unknown as Window;
}

function started(target: Window) {
  const installation = new AppInstallation(target);
  installation.start();
  return installation;
}

function offer(target: Window) {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn(() => Promise.resolve()),
  });
  target.dispatchEvent(event);
  return event;
}

describe('AppInstallation', () => {
  it('knows that it runs installed', () => {
    expect(started(fakeWindow({ standaloneMode: true })).snapshot()).toBe(InstallState.Installed);
    expect(started(fakeWindow({ standalone: true })).snapshot()).toBe(InstallState.Installed);
    expect(started(fakeWindow()).snapshot()).toBe(InstallState.ByHand);
  });

  it('keeps the offer of the browser and uses it once', async () => {
    const target = fakeWindow();
    const installation = started(target);
    const event = offer(target);

    expect(event.defaultPrevented).toBe(true);
    expect(installation.snapshot()).toBe(InstallState.Promptable);
    await installation.prompt();
    await installation.prompt();

    expect(event.prompt).toHaveBeenCalledOnce();
    expect(installation.snapshot()).toBe(InstallState.ByHand);
  });

  it('is installed after the browser installed it', () => {
    const target = fakeWindow();
    const installation = started(target);
    const listener = vi.fn();
    installation.subscribe(listener);
    offer(target);

    target.dispatchEvent(new Event('appinstalled'));

    expect(installation.snapshot()).toBe(InstallState.Installed);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
