import { expect, it, vi } from 'vitest';

import type { StudioUpdater } from './studio-updater';
import { registerUpdateIpc } from './update-ipc';

function register() {
  const updater = {
    start: vi.fn(() => Promise.resolve()),
    view: vi.fn(() => 'view'),
    setAutomatic: vi.fn(),
    setChannel: vi.fn(),
  };
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  registerUpdateIpc((channel, handler) => handlers.set(channel, handler), updater as unknown as StudioUpdater);
  const call = async (name: string, value?: unknown) => handlers.get(`studio:updates:${name}`)!(value);
  return { updater, call };
}

it('waits for the settings and passes on valid requests', async () => {
  const { updater, call } = register();

  await expect(call('view')).resolves.toBe('view');
  await call('set-automatic', false);
  await call('set-channel', 'test');

  expect(updater.start).toHaveBeenCalledTimes(3);
  expect(updater.setAutomatic).toHaveBeenCalledWith(false);
  expect(updater.setChannel).toHaveBeenCalledWith('test');
});

it.each([
  ['set-automatic', 'yes'],
  ['set-automatic', undefined],
  ['set-channel', 'nightly'],
  ['set-channel', null],
])('refuses %s with %s', async (name, value) => {
  const { updater, call } = register();

  await expect(call(name, value)).rejects.toThrow('Invalid update request.');
  expect(updater.setAutomatic).not.toHaveBeenCalled();
  expect(updater.setChannel).not.toHaveBeenCalled();
});
