import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { planTerminalBuild } from './setup.ts';

it('compiles the terminal of the Studio on Linux, once for each installation', () => {
  const root = mkdtempSync(join(tmpdir(), 'verify-setup-'));
  const build = [['npx', 'node-gyp', 'rebuild', '--directory=node_modules/node-pty']];
  try {
    expect(planTerminalBuild(true, 'darwin', root)).toEqual([]);
    expect(planTerminalBuild(true, 'linux', root)).toEqual(build);
    mkdirSync(join(root, 'node_modules/node-pty/build/Release'), { recursive: true });
    writeFileSync(join(root, 'node_modules/node-pty/build/Release/pty.node'), '');
    expect(planTerminalBuild(true, 'linux', root)).toEqual([]);
    expect(planTerminalBuild(false, 'linux', root)).toEqual(build);
  } finally {
    rmSync(root, { recursive: true });
  }
});
