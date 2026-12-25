import { watch } from 'node:fs';
import { basename, dirname } from 'node:path';

import { displayPath } from './read-json.ts';

const ignoredFolders = ['dist', 'node_modules', '.git'];
const debounceMs = 100;

export function runAfterEveryChange(
  directory: string,
  action: () => Promise<void>,
  signal?: AbortSignal,
  files: readonly string[] = [],
): Promise<void> {
  return new Promise((resolve, reject) => {
    let timer: NodeJS.Timeout | undefined;
    let isRunning = false;
    let running = Promise.resolve();
    let hasChanged = false;

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(start, debounceMs);
    };
    const watchers = [
      watch(directory, { recursive: true }, (_, file) => {
        if (file === null || !ignoredFolders.includes(file.split(/[\\/]/)[0]!)) {
          schedule();
        }
      }),
      // Why: editors replace a file when they save it, which ends a watch on the file itself.
      ...files.map((watched) =>
        watch(dirname(watched), (_, file) => {
          if (file === null || file === basename(watched)) {
            schedule();
          }
        }),
      ),
    ];
    const close = () => {
      clearTimeout(timer);
      watchers.forEach((watcher) => watcher.close());
    };

    function start() {
      hasChanged = true;
      if (!isRunning) {
        isRunning = true;
        running = run();
      }
    }

    async function run() {
      while (hasChanged && !signal?.aborted) {
        hasChanged = false;
        try {
          await action();
        } catch (error) {
          console.error((error as Error).message);
        }
      }
      isRunning = false;
    }

    watchers.forEach((watcher) =>
      watcher.on('error', (error) => {
        close();
        hasChanged = false;
        void running.then(() => reject(error));
      }),
    );
    signal?.addEventListener('abort', () => {
      close();
      void running.then(resolve);
    });

    console.log(`Watching ${displayPath(directory)}, stop with Ctrl+C.`);
    start();
  });
}
