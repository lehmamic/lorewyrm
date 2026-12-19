import { chmodSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const studio = join(import.meta.dirname, '../src/studio/package.json');
const prebuilds = join(dirname(createRequire(studio).resolve('node-pty/package.json')), 'prebuilds');

// npm unpacks the helper of node-pty without its executable bit, and no terminal starts on macOS
for (const folder of existsSync(prebuilds) ? readdirSync(prebuilds) : []) {
  const helper = join(prebuilds, folder, 'spawn-helper');
  if (existsSync(helper)) {
    chmodSync(helper, 0o755);
  }
}
