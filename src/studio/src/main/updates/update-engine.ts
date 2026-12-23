import { autoUpdater as squirrel } from 'electron';
import electronUpdater from 'electron-updater';

import { isNothingPublished } from './is-nothing-published';

export type UpdateEngine = {
  quitsApp: boolean;
  configure: (options: { allowsTestVersions: boolean }) => void;
  check: () => Promise<string | null>;
  download: (onProgress: (percent: number) => void) => Promise<void>;
  install: () => void;
  onError: (listener: (error: unknown) => void) => void;
};

function waitForSquirrel() {
  let stop = () => undefined as void;
  const done = new Promise<void>((resolve, reject) => {
    const finish = () => resolve();
    squirrel.on('update-downloaded', finish);
    squirrel.on('error', reject);
    stop = () => {
      squirrel.off('update-downloaded', finish);
      squirrel.off('error', reject);
    };
  });
  return { done, stop };
}

export function createUpdateEngine(): UpdateEngine {
  const { autoUpdater } = electronUpdater;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowDowngrade = false;

  return {
    quitsApp: true,
    configure: ({ allowsTestVersions }) => {
      autoUpdater.allowPrerelease = allowsTestVersions;
      // Without a channel the updater takes the newest tag of the repository, also one of an npm package
      autoUpdater.channel = allowsTestVersions ? 'alpha' : 'latest';
      // Setting the channel switches this on
      autoUpdater.allowDowngrade = false;
    },
    check: async () => {
      try {
        const result = await autoUpdater.checkForUpdates();
        return result?.isUpdateAvailable ? result.updateInfo.version : null;
      } catch (error) {
        if (isNothingPublished(error)) {
          return null;
        }
        throw error;
      }
    },
    download: async (onProgress) => {
      const forward = ({ percent }: { percent: number }) => onProgress(percent);
      const staged = waitForSquirrel();
      autoUpdater.on('download-progress', forward);
      try {
        // downloadUpdate() ends when Squirrel has received the file, not when it has unpacked and verified it
        await Promise.all([autoUpdater.downloadUpdate(), staged.done]);
      } finally {
        staged.stop();
        autoUpdater.off('download-progress', forward);
      }
    },
    install: () => autoUpdater.quitAndInstall(),
    onError: (listener) => void autoUpdater.on('error', listener),
  };
}
