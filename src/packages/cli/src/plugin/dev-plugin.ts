import { accessSync, mkdtempSync, rmSync, watch } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { inspectPackage } from '../inspect/inspect-package.ts';
import { displayPath } from '../read-json.ts';
import { signInForUploads } from '../upload/upload-package.ts';
import { devSuffix } from './dev-version.ts';
import { testPlugin } from './test-plugin.ts';

const ignoredFolders = ['dist', 'node_modules', '.git'];
const debounceMs = 100;

export async function devPlugin(
  directory: string,
  { target, withReport = false, signal }: { target?: string; withReport?: boolean; signal?: AbortSignal } = {},
): Promise<void> {
  accessSync(directory);
  // Why: the report stays after the end, so an open browser tab can still be reloaded.
  const report = withReport ? join(mkdtempSync(join(tmpdir(), 'lorewyrm-report-')), 'report.html') : undefined;
  const inspect = async (built: string) => {
    if (report) {
      console.log(await inspectPackage(built, { output: report }));
    }
  };
  if (!target) {
    return runAfterEveryChange(
      directory,
      async () => {
        console.log(await testPlugin(directory));
        await inspect(join(directory, 'dist'));
      },
      signal,
    );
  }

  const upload = await signInForUploads(target);
  const prerelease = devSuffix();
  const output = mkdtempSync(join(tmpdir(), 'lorewyrm-plugin-dev-'));
  try {
    await runAfterEveryChange(
      directory,
      async () => {
        console.log(await testPlugin(directory, { prerelease, output }));
        await inspect(output);
        await upload(output);
      },
      signal,
    );
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}

function runAfterEveryChange(directory: string, action: () => Promise<void>, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    let timer: NodeJS.Timeout | undefined;
    let isRunning = false;
    let running = Promise.resolve();
    let hasChanged = false;

    const watcher = watch(directory, { recursive: true }, (_, file) => {
      if (file !== null && ignoredFolders.includes(file.split(/[\\/]/)[0]!)) {
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(start, debounceMs);
    });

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

    watcher.on('error', (error) => {
      clearTimeout(timer);
      watcher.close();
      hasChanged = false;
      void running.then(() => reject(error));
    });
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      watcher.close();
      void running.then(resolve);
    });

    console.log(`Watching ${displayPath(directory)}, stop with Ctrl+C.`);
    start();
  });
}
