import type { HandleIpc } from '../agents/agent-ipc';
import type { StudioUpdater } from './studio-updater';
import { isUpdateChannel } from './update-settings-store';

export function registerUpdateIpc(handle: HandleIpc, updater: StudioUpdater): void {
  const on = (name: string, handler: (value: unknown) => unknown) =>
    handle(`studio:updates:${name}`, async (value) => {
      await updater.start();
      return handler(value);
    });

  on('view', () => updater.view());
  on('check', () => updater.check());
  on('download', () => updater.download());
  on('prepare-install', () => updater.prepareInstall());
  on('install', () => updater.install());
  on('set-automatic', (isAutomatic) => {
    if (typeof isAutomatic !== 'boolean') {
      throw new Error('Invalid update request.');
    }
    return updater.setAutomatic(isAutomatic);
  });
  on('set-channel', (channel) => {
    if (!isUpdateChannel(channel)) {
      throw new Error('Invalid update request.');
    }
    return updater.setChannel(channel);
  });
}
