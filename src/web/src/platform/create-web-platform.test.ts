import { describe, expect, it, vi } from 'vitest';

import { NotificationPermission } from '@lorewyrm/shared';

import { createWebPlatform } from './create-web-platform';

function fakeWindow(permission: string | null) {
  const shown: { title: string; body?: string }[] = [];
  const store = new Map<string, string>();
  const Notification = Object.assign(
    function (this: unknown, title: string, options: { body?: string }) {
      shown.push({ title, body: options.body });
    },
    { permission, requestPermission: vi.fn(() => Promise.resolve('granted')) },
  );
  const target = {
    navigator: { platform: 'MacIntel', maxTouchPoints: 0 },
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
    ...(permission === null ? {} : { Notification }),
  } as unknown as Window;
  return { target, shown, Notification };
}

describe('createWebPlatform', () => {
  it('stores values in the local storage', () => {
    const { target } = fakeWindow('default');
    const platform = createWebPlatform(target);

    platform.storage.set('key', 'value');
    expect(platform.storage.get('key')).toBe('value');
    platform.storage.remove('key');
    expect(platform.storage.get('key')).toBeNull();
  });

  it('survives a storage that throws', () => {
    const target = {
      navigator: {},
      get localStorage(): Storage {
        throw new Error('blocked');
      },
    } as unknown as Window;
    const platform = createWebPlatform(target);

    expect(platform.storage.get('key')).toBeNull();
    expect(() => platform.storage.set('key', 'value')).not.toThrow();
  });

  it('shows a notification only with permission', async () => {
    const granted = fakeWindow('granted');
    const blocked = fakeWindow('denied');

    createWebPlatform(granted.target).notifications.notify({ title: 'Session tonight', body: '19:30' });
    createWebPlatform(blocked.target).notifications.notify({ title: 'Session tonight' });

    expect(granted.shown).toEqual([{ title: 'Session tonight', body: '19:30' }]);
    expect(blocked.shown).toEqual([]);
    await expect(createWebPlatform(blocked.target).notifications.requestPermission()).resolves.toBe(
      NotificationPermission.Granted,
    );
  });

  it('reports denied notifications when the browser has none', () => {
    expect(createWebPlatform(fakeWindow(null).target).notifications.permission()).toBe(NotificationPermission.Denied);
  });

  it('copies a link with the public address', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    const target = {
      navigator: { clipboard: { writeText } },
      location: { origin: 'https://lorewyrm.example' },
    } as unknown as Window;

    await createWebPlatform(target).links.copy('/invitations/abc');

    expect(writeText).toHaveBeenCalledExactlyOnceWith('https://lorewyrm.example/invitations/abc');
  });

  it('offers the Studio on a Mac', () => {
    expect(createWebPlatform(fakeWindow(null).target).studioDownloadUrl).toMatch(/Lorewyrm-Studio-mac\.dmg$/);
  });

  it('downloads a saved file through a link', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn(() => 'blob:export');
    URL.revokeObjectURL = vi.fn();

    await expect(createWebPlatform(window).files.save({ name: 'export.json', content: '{}' })).resolves.toBe(true);

    expect(click).toHaveBeenCalledOnce();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:export');
  });

  it('is updated by loading the page again', () => {
    const reload = vi.fn();
    const { clientUpdate } = createWebPlatform({
      ...fakeWindow(null).target,
      location: { reload },
    } as unknown as Window);

    if ('reload' in clientUpdate) {
      clientUpdate.reload();
    }

    expect(reload).toHaveBeenCalledOnce();
  });
});
