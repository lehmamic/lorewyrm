import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { CliError, script } from './cli.ts';

export const repository = resolve(import.meta.dirname, '../..');
export const verifyFolder = join(repository, '.verify');
export const runFolder = join(verifyFolder, 'run');
export const studioRoot = join(repository, 'src/studio');
export const studioMain = join(studioRoot, 'out/main/index.js');
export const studioPids = join(runFolder, 'studio-pids.json');
export const webBuildFolder = join(runFolder, 'web');
const statePath = join(runFolder, 'instance.json');

export type StartedProcess = { name: string; pid: number; command: string };

export type Instance = {
  id: string;
  launchedAt: number;
  serverBuiltAt: number;
  webBuiltAt: number;
  studioBuiltAt?: number;
  ready: boolean;
  evidence: string;
  ports: { harness: number; server: number; web: number; mongo: number; smtp: number; mailpit: number };
  // Started by this tool. Everything else belongs to the AppHost.
  processes: StartedProcess[];
  appHostPid?: number;
  dashboard?: string;
};

export const localUrl = (port: number) => `http://localhost:${port}`;

export function readInstance(): Instance | null {
  return existsSync(statePath) ? (JSON.parse(readFileSync(statePath, 'utf8')) as Instance) : null;
}

export function requireInstance(): Instance {
  const instance = readInstance();
  if (!instance) {
    throw new CliError('Nothing is launched from this checkout.', `Run: ${script} launch`);
  }
  return instance;
}

export function writeInstance(instance: Instance): void {
  mkdirSync(runFolder, { recursive: true });
  writeFileSync(statePath, `${JSON.stringify(instance, null, 2)}\n`);
}

// A pid can be reused, so a process only counts as ours while its command line still matches.
export function isRunning({ pid, command }: StartedProcess): boolean {
  try {
    return execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' }).includes(command);
  } catch {
    return false;
  }
}
