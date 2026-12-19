import { realpathSync } from 'node:fs';

import type { SetupCommand, UpdateStep } from '../agent-setup';

const cask = /\/Caskroom\/([\w.@-]+)\//;

function realPath(file: string): string {
  try {
    return realpathSync(file);
  } catch {
    return file;
  }
}

export function updateStepFor(command: SetupCommand, typed: string, resolve = realPath): UpdateStep {
  const name = cask.exec(resolve(command.file))?.[1];
  return name ? { command: null, typed: `brew upgrade --cask ${name}` } : { command, typed };
}
