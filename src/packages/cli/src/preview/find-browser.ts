import { existsSync } from 'node:fs';
import { posix, win32 } from 'node:path';

type Search = { env?: NodeJS.ProcessEnv; platform?: NodeJS.Platform; exists?: (path: string) => boolean };

const macPrograms = ['Google Chrome.app/Contents/MacOS/Google Chrome', 'Chromium.app/Contents/MacOS/Chromium'];
const windowsPrograms = ['Google\\Chrome\\Application\\chrome.exe', 'Chromium\\Application\\chrome.exe'];
const linuxPrograms = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];

function usualPlaces(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): string[] {
  if (platform === 'darwin') {
    const roots = ['/Applications', ...(env['HOME'] ? [posix.join(env['HOME'], 'Applications')] : [])];
    return roots.flatMap((root) => macPrograms.map((program) => posix.join(root, program)));
  }
  if (platform === 'win32') {
    const roots = [env['PROGRAMFILES'], env['PROGRAMFILES(X86)'], env['LOCALAPPDATA']].filter(Boolean) as string[];
    return roots.flatMap((root) => windowsPrograms.map((program) => win32.join(root, program)));
  }
  const folders = [...(env['PATH'] ?? '').split(':').filter(Boolean), '/usr/bin', '/snap/bin'];
  return linuxPrograms.flatMap((program) => folders.map((folder) => posix.join(folder, program)));
}

export function findBrowser({
  env = process.env,
  platform = process.platform,
  exists = existsSync,
}: Search = {}): string {
  const chosen = env['CHROME_PATH'];
  if (chosen) {
    if (!exists(chosen)) {
      throw new Error(`CHROME_PATH points to ${chosen}, which does not exist. Set it to a Chrome or Chromium program.`);
    }
    return chosen;
  }
  const found = usualPlaces(env, platform).find((path) => exists(path));
  if (!found) {
    throw new Error('No Chrome or Chromium found. Install one, or set CHROME_PATH to its program.');
  }
  return found;
}
