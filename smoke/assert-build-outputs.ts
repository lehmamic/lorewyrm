import { existsSync } from 'node:fs';
import { relative } from 'node:path';

import { repositoryRoot, studioMainPath, webIndexPath } from './paths';

export function assertBuildOutputs() {
  const missing = [webIndexPath, studioMainPath].filter((path) => !existsSync(path));

  if (missing.length > 0) {
    const list = missing.map((path) => relative(repositoryRoot, path)).join(', ');
    throw new Error(`Build output missing (${list}): run \`npm run build\` first.`);
  }
}
