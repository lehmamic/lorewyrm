import { accessSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { inspectPackage } from '../inspect/inspect-package.ts';
import { runAfterEveryChange } from '../run-after-every-change.ts';
import { signInForUploads } from '../upload/upload-package.ts';
import { devSuffix } from './dev-version.ts';
import { testPlugin } from './test-plugin.ts';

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
