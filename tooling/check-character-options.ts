import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const folder = process.argv[2];
if (!folder || !existsSync(join(folder, 'pack.json'))) {
  console.error('Usage: node tooling/check-character-options.ts <content pack folder>');
  process.exit(2);
}

const { status } = spawnSync('npx', ['vitest', 'run', 'content-pack', '--reporter=verbose'], {
  cwd: resolve(import.meta.dirname, '../src/systems/dnd-2024'),
  env: { ...process.env, CHARACTER_OPTIONS_PACK: resolve(folder) },
  stdio: 'inherit',
});
process.exit(status ?? 1);
