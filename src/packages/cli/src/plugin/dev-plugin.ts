import { watch } from 'node:fs';

import { displayPath } from '../read-json.ts';
import { testPlugin } from './test-plugin.ts';

const ignoredFolders = ['dist', 'node_modules', '.git'];
const debounceMs = 100;

export function devPlugin(directory: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    let timer: NodeJS.Timeout | undefined;
    let isRunning = false;
    let hasChanged = false;

    const watcher = watch(directory, { recursive: true }, (_, file) => {
      if (file !== null && ignoredFolders.includes(file.split(/[\\/]/)[0]!)) {
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(() => void run(), debounceMs);
    });

    async function run() {
      hasChanged = true;
      if (isRunning) {
        return;
      }
      isRunning = true;
      while (hasChanged && !signal?.aborted) {
        hasChanged = false;
        try {
          console.log(await testPlugin(directory));
        } catch (error) {
          console.error((error as Error).message);
        }
      }
      isRunning = false;
    }

    watcher.on('error', (error) => {
      clearTimeout(timer);
      watcher.close();
      reject(error);
    });
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      watcher.close();
      resolve();
    });

    console.log(`Watching ${displayPath(directory)}, stop with Ctrl+C.`);
    void run();
  });
}
