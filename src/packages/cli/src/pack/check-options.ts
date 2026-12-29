import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

import { displayPath, readJson } from '../read-json.ts';
import { withCompletedPack } from './completed-pack.ts';
import { requireValidContentPack } from './content-pack-problems.ts';

const script = 'check-options';

export function checkOptions(packDirectory: string, pluginDirectory: string): number {
  requireValidContentPack(packDirectory);

  const { scripts } = readJson<{ scripts?: Record<string, string> }>(join(pluginDirectory, 'package.json'));
  if (!scripts?.[script]) {
    throw new Error(
      `${displayPath(pluginDirectory)}/package.json has no script "${script}". It gets the folder of the content pack in LOREWYRM_CONTENT_PACK.`,
    );
  }

  const { status, error } = withCompletedPack(packDirectory, pluginDirectory, (directory) =>
    spawnSync('npm', ['run', script], {
      cwd: pluginDirectory,
      env: { ...process.env, LOREWYRM_CONTENT_PACK: directory },
      stdio: 'inherit',
      // Why: on Windows npm is a .cmd file, which needs a shell. The arguments are fixed.
      shell: process.platform === 'win32',
    }),
  );
  if (error) {
    throw error;
  }
  return status ?? 1;
}
