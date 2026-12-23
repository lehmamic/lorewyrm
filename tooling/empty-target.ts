import { mkdirSync, rmSync } from 'node:fs';
import { relative } from 'node:path';

export function emptyTarget(target: string, packageRoot: string): void {
  if (!relative(target, packageRoot).startsWith('..')) {
    throw new Error(`${target} contains the sources of the package.`);
  }
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
}
